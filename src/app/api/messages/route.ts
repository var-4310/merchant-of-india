import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_MESSAGES, MessageItem } from "@/data/rfq/store";
import { verifySessionToken } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  let messages = IN_MEMORY_MESSAGES;
  if (conversationId) {
    messages = messages.filter((m) => m.conversationId === conversationId);
  }

  return NextResponse.json({
    success: true,
    data: messages,
  });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("mo_session")?.value;
    const user = token ? verifySessionToken(token) : null;

    const body = await request.json();
    const { conversationId, content } = body;

    if (!conversationId || !content) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Conversation ID and content required" } },
        { status: 400 }
      );
    }

    const newMessage: MessageItem = {
      id: "msg-" + Date.now(),
      conversationId,
      senderId: user?.id || "guest-user",
      senderName: user?.fullName || "Verified User",
      content,
      createdAt: new Date().toISOString(),
    };

    IN_MEMORY_MESSAGES.push(newMessage);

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
