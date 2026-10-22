import { NextResponse } from "next/server";
import { OtpDeliveryError, generateAndSendOtp } from "@/lib/auth/otp";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phoneNumber } = body;

    if (!phoneNumber) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Phone number is required." } },
        { status: 400 }
      );
    }

    const result = await generateAndSendOtp(phoneNumber);

    return NextResponse.json({
      success: true,
      data: {
        message: result.message,
        testOtp: result.testOtp,
      },
    });
  } catch (error) {
    // [D4-a / ADR-009] The auth-OTP posture contract is API-typed: invalid
    // numbers and undeliverable production postures map code+status verbatim
    // (e.g. 503 SMS_PROVIDER_NOT_CONFIGURED) instead of silently minting a
    // deliverable-less code.
    if (error instanceof OtpDeliveryError) {
      return NextResponse.json(
        { success: false, error: { code: error.code, message: error.message } },
        { status: error.status }
      );
    }
    // [D5] Full trace stays server-side; the envelope never echoes
    // driver/library internals to the client.
    console.error("[api/auth/otp/send] failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to send OTP." } },
      { status: 500 }
    );
  }
}
