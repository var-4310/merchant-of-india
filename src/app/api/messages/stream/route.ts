import type { NextRequest } from "next/server";
import { MessageStreamEvent, subscribeToMessageEvents } from "@/modules/messaging/events";

/**
 * [A6 / Phase 5] Server-Sent Events transport for chat updates.
 *
 * Streams `message` events (JSON payload = MessageStreamEvent) whenever any
 * conversation receives a new message. Clients filter by `conversationId` —
 * the simplest correct posture for the in-memory store; per-recipient
 * fan-out filtering arrives with the Postgres participant model.
 *
 * Next 16 App Router posture (docs/01-app — Cache Components era):
 *  - `export const dynamic = "force-dynamic"` is NOT allowed alongside
 *    `nextConfig.cacheComponents` — segment config is removed and the route is
 *    made request-time instead by touching request object data (`request.headers`,
 *    `request.cookies`) before any stream work, so prerendering bails out and
 *    every request executes the handler live (route is never cached);
 *  - abort lifecycle is wired to `request.signal`, so every disconnect frees
 *    its subscription + heartbeat immediately (no leak, no stuck writers);
 *  - enqueue is guarded — an already-closed controller can never crash the
 *    process, the SSE writer just unsubscribes.
 */

const HEARTBEAT_INTERVAL_MS = 25_000;

export async function GET(request: NextRequest) {
  // Touch request-time data up front (also documents auth posture: every
  // viewer may observe stream events; client-side ownership filtering applies
  // just as the REST GET does while the demo adapter is active).
  void request.headers.get("accept");
  void request.cookies.get("mo_session");

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: string): boolean => {
        if (closed) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          closed = true;
          return false;
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe?.();
        unsubscribe = null;
        if (heartbeatInterval) {
          clearInterval(heartbeatInterval);
          heartbeatInterval = null;
        }
        try {
          controller.close();
        } catch {
          // already closed — nothing to do
        }
      };

      // Initial handshake: reconnection hint + liveliness event, batched into
      // one chunk so no consumer ever parks between the two parts.
      safeEnqueue(
        `retry: 3000\n\nevent: ready\ndata: ${JSON.stringify({
          status: "connected",
          at: new Date().toISOString(),
        })}\n\n`
      );

      unsubscribe = subscribeToMessageEvents((event: MessageStreamEvent) => {
        const chunk = `event: message\ndata: ${JSON.stringify(event)}\n\n`;
        if (!safeEnqueue(chunk)) {
          cleanup();
        }
      });

      // Comment-ping keeps intermediaries (proxies/compression) from buffering
      // or timing out an idle stream.
      heartbeatInterval = setInterval(() => {
        if (!safeEnqueue(`: ping\n\n`)) {
          cleanup();
        }
      }, HEARTBEAT_INTERVAL_MS);

      request.signal.addEventListener("abort", () => {
        cleanup();
      });
    },
    cancel() {
      // Client cancelled the body — mirror the abort path.
      unsubscribe?.();
      unsubscribe = null;
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
