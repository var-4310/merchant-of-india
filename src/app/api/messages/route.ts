import { NextRequest, NextResponse } from "next/server";
import {
  IN_MEMORY_MESSAGES,
  IN_MEMORY_CONVERSATIONS,
  MessageItem,
  ConversationThreadItem,
} from "@/data/rfq/store";
import { publishMessageEvent } from "@/modules/messaging/events";
import { notifyNewMessage } from "@/modules/messaging/notifications";
import { resolveDemoSession } from "@/lib/auth/demo-session";
import { getActiveDataAdapter } from "@/lib/db";
import {
  MessagingServiceError,
  conversationRowToThreadPayload,
  ensurePostgresConversation,
  isConversationParticipant,
  listPostgresConversations,
  loadPostgresConversation,
  sendPostgresMessage,
} from "@/modules/messaging/messaging-postgres";
import { requireRegisteredSessionUser, unregisteredSessionResponse } from "@/lib/auth/session-user";

/**
 * [Phase-1.5 write cutover — Agent A6] Adapter-branded messaging surface.
 * Local-fallback (offline SQLite bundle / preview posture) keeps the historical
 * in-memory demo behavior byte-identical — including the cookie-less demo-buyer
 * identity; the postgres adapter serves seeded `conversations`/`messages`
 * tables, persists sends transactionally and gates posting behind a real session
 * (see src/modules/messaging/messaging-postgres.ts + docs/DECISIONS.md ADR-007).
 */

/** Single-conversation messages (GET ?conversationId=). */
async function postgresConversationMessages(
  request: NextRequest,
  conversationId: string
): Promise<NextResponse> {
  const { user } = resolveDemoSession(request);
  if (!user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Sign in to read conversations" },
      },
      { status: 401 }
    );
  }
  const row = await loadPostgresConversation(conversationId);
  if (!row) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
      { status: 404 }
    );
  }
  if (!isConversationParticipant(user, row)) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "FORBIDDEN", message: "You are not a participant of this conversation" },
      },
      { status: 403 }
    );
  }
  return NextResponse.json({
    success: true,
    data: row.messages.map((message) => ({
      id: message.id,
      conversationId,
      senderId: message.senderId,
      senderName: message.senderName,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
    })),
  });
}

/** Thread board + `?with=` lazy resume over the seeded participants (ADR-007). */
async function postgresThreadBoard(request: NextRequest, withPartner: string | null): Promise<NextResponse> {
  const { user } = resolveDemoSession(request);

  // `?with=Supplier+Name` — same lazy-resume affordance as the demo store,
  // keyed by the canonical (buyerUserId, sellerBusinessId, subject). Requires
  // a sessioned buyer; a no-cookie or seller-side viewer simply gets the
  // board (no factitious foreign keys are created for unresolvable names).
  if (withPartner && user && !user.businessId) {
    try {
      await ensurePostgresConversation(user, withPartner);
    } catch (error) {
      console.warn("[api/messages] lazy thread resume skipped:", error);
    }
  }

  // The demo GET lists ALL threads (the `with` handle only ensures presence),
  // so the board mirrors that contract in both adapters.
  const rows = await listPostgresConversations(user, { withPartner: undefined });
  return NextResponse.json({
    success: true,
    data: rows.map((row) => conversationRowToThreadPayload(row, user)),
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");
  const withPartner = searchParams.get("with");

  if (getActiveDataAdapter() === "postgres") {
    try {
      if (conversationId) {
        return await postgresConversationMessages(request, conversationId);
      }
      return await postgresThreadBoard(request, withPartner);
    } catch (error) {
      console.warn("[api/messages] PostgreSQL read failed; serving the in-memory demo feed.", error);
      // fall through to the in-memory board (resilience posture, never a 500)
    }
  }

  // If a specific conversationId is requested, return messages for that conversation
  if (conversationId) {
    const messages = IN_MEMORY_MESSAGES.filter((m) => m.conversationId === conversationId);
    return NextResponse.json({
      success: true,
      data: messages,
    });
  }

  // If withPartner is provided, find or lazily create a conversation thread
  if (withPartner) {
    const partnerClean = withPartner.trim().toLowerCase();
    let thread = IN_MEMORY_CONVERSATIONS.find(
      (c) => c.partner.toLowerCase().includes(partnerClean) || partnerClean.includes(c.partner.toLowerCase())
    );

    if (!thread) {
      thread = {
        id: "th-" + Date.now(),
        partner: withPartner.trim(),
        item: "Direct Inquiry",
        lastMsg: "Conversation started",
        time: "Just now",
        verified: true,
      };
      IN_MEMORY_CONVERSATIONS.unshift(thread);
    }
  }

  // Return threads list and conversations
  const threadsWithMessages = IN_MEMORY_CONVERSATIONS.map((thread) => {
    const threadMessages = IN_MEMORY_MESSAGES.filter((m) => m.conversationId === thread.id);
    const lastMessage = threadMessages[threadMessages.length - 1];
    return {
      ...thread,
      lastMsg: lastMessage ? lastMessage.content : thread.lastMsg,
      messages: threadMessages,
    };
  });

  return NextResponse.json({
    success: true,
    data: threadsWithMessages,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content, partner, item } = body;

    if (!content || !content.trim()) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Message content cannot be empty" } },
        { status: 400 }
      );
    }

    const { user } = resolveDemoSession(request);

    // [Phase-1.5 / ADR-007] PostgreSQL write cutover: real-account messages,
    // transactional insert + thread preview update, DB-true recipients.
    if (getActiveDataAdapter() === "postgres") {
      if (!user) {
        return NextResponse.json(
          { success: false, error: { code: "UNAUTHORIZED", message: "Sign in to send messages" } },
          { status: 401 }
        );
      }

      // [D4-b / ADR-009] Stale sessions cannot bind the messages.senderId
      // foreign key — the ONE requireRegisteredSessionUser helper now runs
      // this DB-existence gate (postgres posture only; the message stays
      // canonical for probe parity). Fresh OTP logins now pass it too, since
      // the verify path registers the caller into `users` (see
      // src/lib/auth/session-user.ts).
      const registration = await requireRegisteredSessionUser(request);
      if (registration.status === "unregistered") {
        return unregisteredSessionResponse();
      }

      const result = await sendPostgresMessage(user, {
        conversationId: typeof body.conversationId === "string" ? body.conversationId : undefined,
        partner: typeof partner === "string" ? partner : undefined,
        item: typeof item === "string" ? item : undefined,
        content: content.trim(),
      });

      const threadLabel = conversationRowToThreadPayload(result.conversation, user);

      // [A6 / Phase 1.5] Realtime fan-out from the DB-backed write: identical
      // wire format (ready handshake / message events / heartbeats unchanged).
      publishMessageEvent({
        type: "message.created",
        conversationId: result.conversation.id,
        partner: threadLabel.partner,
        item: threadLabel.item,
        message: result.message,
      });
      notifyNewMessage(result.message, {
        conversationId: result.conversation.id,
        partner: threadLabel.partner,
        viewerId: user.id,
        partnerBusinessId: result.conversation.sellerBusiness.id,
        conversationBuyerId: result.conversation.buyerUser.id,
        senderSide: result.senderSide,
      });

      return NextResponse.json({
        success: true,
        data: result.message,
      });
    }

    // [Phase 5] Demo-aware identity resolution: a real `mo_session` cookie
    // wins; in dev-preview (in-memory adapter active) a cookie-less visitor
    // acts as the demo buyer so chat + notification mailboxes stay consistent
    // across the messaging domain.
    const bodyConversationId = typeof body.conversationId === "string" ? body.conversationId : undefined;
    let conversationId: string | undefined = bodyConversationId;

    // Auto-create conversation if partner is specified and conversationId does not exist
    if (!conversationId && partner) {
      const existing = IN_MEMORY_CONVERSATIONS.find(
        (c) => c.partner.toLowerCase() === partner.trim().toLowerCase()
      );
      if (existing) {
        conversationId = existing.id;
      } else {
        const newThread: ConversationThreadItem = {
          id: "th-" + Date.now(),
          partner: partner.trim(),
          item: item || "Direct Inquiry",
          lastMsg: content.trim(),
          time: "Just now",
          verified: true,
        };
        IN_MEMORY_CONVERSATIONS.unshift(newThread);
        conversationId = newThread.id;
      }
    }

    if (!conversationId) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Conversation ID or partner required" } },
        { status: 400 }
      );
    }

    const newMessage: MessageItem = {
      id: "msg-" + Date.now(),
      conversationId,
      senderId: user?.id || "guest-user",
      senderName: user?.fullName || "Verified Buyer",
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };

    IN_MEMORY_MESSAGES.push(newMessage);

    // Update last message on thread
    const thread = IN_MEMORY_CONVERSATIONS.find((t) => t.id === conversationId);
    if (thread) {
      thread.lastMsg = content.trim();
      thread.time = "Just now";
    }

    // [A6 / Phase 5] Realtime fan-out + partner notification trigger.
    publishMessageEvent({
      type: "message.created",
      conversationId,
      partner: thread?.partner || partner || "",
      item: thread?.item || item || "Direct Inquiry",
      message: newMessage,
    });
    notifyNewMessage(newMessage, {
      conversationId,
      partner: thread?.partner || partner || "",
      viewerId: user?.id,
    });

    return NextResponse.json({
      success: true,
      data: newMessage,
    });
  } catch (error) {
    if (error instanceof MessagingServiceError) {
      return NextResponse.json(
        { success: false, error: { code: error.code, message: error.message } },
        { status: error.status }
      );
    }
    // Non-domain failures (DB outages, formatting regressions) must stay
    // visible in logs for monitoring — never swallow the stack silently.
    console.error("[api/messages] POST failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to send message", details: String(error) } },
      { status: 500 }
    );
  }
}
