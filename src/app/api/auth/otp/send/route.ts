import { NextResponse } from "next/server";
import { OtpDeliveryError, generateAndSendOtp } from "@/lib/auth/otp";
import { checkOtpRateLimit } from "@/lib/auth/rate-limit";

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

    const cleanNumber = String(phoneNumber).replace(/\D/g, "").slice(-10);

    // Rate limiting: check per clean phone number and optional client IP header
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown-ip";
    const phoneLimit = checkOtpRateLimit(`phone:${cleanNumber}`);
    const ipLimit = ip !== "unknown-ip" ? checkOtpRateLimit(`ip:${ip}`) : { allowed: true, remaining: 3, resetInSeconds: 0 };

    if (!phoneLimit.allowed || !ipLimit.allowed) {
      const waitTime = Math.max(phoneLimit.resetInSeconds, ipLimit.resetInSeconds);
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many OTP requests. Please wait ${waitTime} seconds before requesting another code.`,
          },
        },
        { status: 429 }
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
