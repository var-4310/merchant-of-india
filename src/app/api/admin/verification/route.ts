import { NextRequest, NextResponse } from "next/server";
import { ADMIN_VERIFICATIONS } from "@/data/adminStore";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: ADMIN_VERIFICATIONS,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, action } = body; // action: "VERIFY" | "REJECT"

    const app = ADMIN_VERIFICATIONS.find((v) => v.id === id);
    if (!app) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Application not found" } },
        { status: 404 }
      );
    }

    if (action === "VERIFY") {
      app.status = "VERIFIED";
    } else if (action === "REJECT") {
      app.status = "REJECTED";
    }

    return NextResponse.json({
      success: true,
      data: app,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Moderation action failed", details: String(error) } },
      { status: 500 }
    );
  }
}
