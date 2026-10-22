import { NextResponse, NextRequest } from "next/server";
import { verifyOtpCode } from "@/lib/auth/otp";
import { createSessionToken, type SessionUser } from "@/lib/auth/session";
import { deriveOtpSessionUserId, upsertVerifiedPhoneUser } from "@/lib/auth/session-user";
import { getActiveDataAdapter } from "@/lib/db";

export async function POST(request: NextRequest) {
  let sessionUser: SessionUser;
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

    /**
     * [D4-b / ADR-009] The minted session id MUST be FK-resolvable in the
     * postgres posture — BuyRequirement.buyerId, Message.senderId and every
     * other registered-identity write reference a real `users` row. Successful
     * verifies therefore REGISTER the caller (phone number is the natural key;
     * an existing row keeps its semantic id so seed users re-login canonically),
     * while the local-fallback preview posture keeps the byte-identical demo
     * mint below (no DB upsert — demo sessions stay unregistered on purpose).
     */
    if (getActiveDataAdapter() === "postgres") {
      try {
        const { user: registeredUser } = await upsertVerifiedPhoneUser(cleanNumber, fullName);
        sessionUser = registeredUser;
      } catch (upsertError) {
        // Fail closed: without a registered row the session could never bind
        // the platform's user foreign keys — issue NO credential-less login.
        console.error("[api/auth/otp/verify] user upsert failed:", upsertError);
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "SESSION_REGISTRY_UNAVAILABLE",
              message: "Could not register your session right now — please retry.",
            },
          },
          { status: 503 }
        );
      }
    } else {
      // --- local-fallback: byte-identical pre-cutover demo mint ---
      sessionUser = {
        id: deriveOtpSessionUserId(cleanNumber),
        phoneNumber: "+91" + cleanNumber,
        fullName: fullName || "Registered User",
        role: "BUYER",
      };
    }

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
    // [D5] Full trace stays server-side; the envelope never echoes
    // driver/library internals to the client.
    console.error("[api/auth/otp/verify] failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Verification failed." } },
      { status: 500 }
    );
  }
}
