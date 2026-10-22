import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_MESSAGES, IN_MEMORY_CONVERSATIONS, MessageItem, ConversationThreadItem } from "@/data/rfq/store";
import { publishMessageEvent } from "@/modules/messaging/events";
import { notifyNewMessage } from "@/modules/messaging/notifications";
import { resolveDemoSession } from "@/lib/auth/demo-session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");
  const withPartner = searchParams.get("with");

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
    // [Phase 5] Demo-aware identity resolution: a real `mo_session` cookie
    // wins; in dev-preview (in-memory adapter active) a cookie-less visitor
    // acts as the demo buyer so chat + notification mailboxes stay consistent
    // across the messaging domain.
    const { user } = resolveDemoSession(request);

    const body = await request.json();
    const { content, partner, item } = body;
    let { conversationId } = body;

    if (!content || !content.trim()) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Message content cannot be empty" } },
        { status: 400 }
      );
    }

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
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to send message", details: String(error) } },
      { status: 500 }
    );
  }
}
