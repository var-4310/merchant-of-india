import { NextResponse } from "next/server";
import { verifyOtpCode } from "@/lib/auth/otp";
import { createSessionToken } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phoneNumber, otp, fullName } = body;

    if (!phoneNumber || !otp) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Phone number and OTP are required." } },
        { status: 400 }
      );
    }

    const isValid = await verifyOtpCode(phoneNumber, otp);
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_OTP", message: "Invalid or expired OTP code." } },
        { status: 401 }
      );
    }

    const cleanNumber = phoneNumber.replace(/\D/g, "").slice(-10);

    // Mock or DB user lookup
    // If running in development without a connected live DB, we issue a valid signed session token
    const sessionUser = {
      id: "usr_" + cleanNumber,
      phoneNumber: "+91" + cleanNumber,
      fullName: fullName || "Registered User",
      role: "BUYER" as const,
    };

    const token = createSessionToken(sessionUser);

    const response = NextResponse.json({
      success: true,
      data: {
        user: sessionUser,
        token,
      },
    });

    // Set HTTP-only secure cookie
    response.cookies.set({
      name: "mo_session",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Verification failed.", details: String(error) } },
      { status: 500 }
    );
  }
}
