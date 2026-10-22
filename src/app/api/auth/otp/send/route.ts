import { NextResponse } from "next/server";
import { generateAndSendOtp } from "@/lib/auth/otp";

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

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: { code: "OTP_FAILED", message: result.message } },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        message: result.message,
        testOtp: result.testOtp,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to send OTP.", details: String(error) } },
      { status: 500 }
    );
  }
}
