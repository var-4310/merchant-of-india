/**
 * [A6 / Phase 5] In-process message event bus.
 *
 * Publishes `message.created` events when the messaging API persists a new
 * message. Two consumers subscribe:
 *   1. GET /api/messages/stream — the SSE transport that pushes chat updates
 *      to open browsers without a page refresh.
 *   2. The notification engine (MESSAGE_NEW triggers land in the recipient's
 *      in-app inbox + external channel adapters).
 *
 * Scope note: this is a single-instance bus tied to the current in-memory
 * message store (the ACTIVE data adapter). When Postgres becomes the canonical
 * store (Phase 1 of the checklist) the publish side moves to a database
 * trigger/queue while this interface stays identical for its consumers.
 */

import type { MessageItem } from "@/data/rfq/store";

export interface MessageStreamEvent {
  type: "message.created";
  conversationId: string;
  /** Supplier/business side of the thread (from the conversation record). */
  partner: string;
  /** What the thread is about (listing, RFQ, enquiry...). */
  item: string;
  message: MessageItem;
}

type MessageEventListener = (event: MessageStreamEvent) => void;

const listeners = new Set<MessageEventListener>();

/** Subscribes a consumer; returns an unsubscribe function (idempotent-safe). */
export function subscribeToMessageEvents(listener: MessageEventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Counts of active subscriptions — exposed for health/monitoring checks. */
export function messageBusListenerCount(): number {
  return listeners.size;
}

/**
 * Publishes a message event to every subscriber. Delivery failures in one
 * subscriber (a dead SSE writer) never block the others: each listener is
 * isolated with try/catch and subscriber removal is the subscriber's own job.
 */
export function publishMessageEvent(event: MessageStreamEvent): number {
  let delivered = 0;
  for (const listener of listeners) {
    try {
      listener(event);
      delivered += 1;
    } catch (error) {
      console.error("[messaging:bus] subscriber error", error);
    }
  }
  return delivered;
}
