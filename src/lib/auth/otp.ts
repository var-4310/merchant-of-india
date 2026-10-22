// [A3] OTP issue + verification for phone authentication.
//
// [D4-a posture contract — ADR-009] An OTP request is served by exactly one of
// three transports, decided by resolveOtpTransportMode():
//  - "test"     : dev/staging posture (NODE_ENV !== "production", or the
//                 explicit OTP_TEST_MODE=true lever honored in clearly
//                 non-live environments). Deterministic mock code "123456"
//                 with a `testOtp` echo — NO provider attempt, byte-identical
//                 to the pre-D4 dev behavior.
//  - "live"     : production WITH a usable gateway configured
//                 (SMS_PROVIDER set to a real gateway name + SMS_API_KEY).
//                 Random codes are minted and delivered through the existing
//                 dispatchSms() adapter chain (src/lib/sms.ts).
//  - "refused"  : production WITHOUT a usable provider (SMS_PROVIDER unset or
//                 "mock", or SMS_API_KEY missing). The send FAILS CLOSED with
//                 a typed 503 SMS_PROVIDER_NOT_CONFIGURED — a credential-less
//                 production runtime never mints deliverable-less codes.
//
// OTP_TEST_MODE is a dev/staging-only lever: it is honored when the runtime is
// not production, and in production ONLY while the active data adapter is the
// offline local-fallback posture (a clearly non-live environment). Production
// + the postgres adapter (live user base) refuses it — see ADR-009.

import { dispatchSms } from "@/lib/sms";
import { getActiveDataAdapter } from "@/lib/db";

interface StoredOtp {
  otp: string;
  expiresAt: number;
  attempts: number;
}

const otpCache = new Map<string, StoredOtp>();

export type OtpTransportMode = "test" | "live" | "refused";

/** Explicit, API-typed auth-OTP failure (mapped 1:1 onto the HTTP envelope). */
export class OtpDeliveryError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = "OtpDeliveryError";
    this.code = code;
    this.status = status;
  }
}

/**
 * [D4-a] Resolves which transport serves the current OTP request. Evaluated
 * per call, so runtime environment changes apply immediately.
 *
 * "mock" / unset SMS_PROVIDER is treated as "no provider" for AUTH OTP even
 * though the notification engine's mock adapter accepts non-critical sends:
 * an authentication code that only lands in process logs is deliverable-less
 * by definition (ADR-009). Real gateway names reach "live" only with
 * credentials — otherwise the adapter chain itself refuses and the send
 * surfaces the same typed 503.
 */
export function resolveOtpTransportMode(): OtpTransportMode {
  const isProduction = process.env.NODE_ENV === "production";
  if (!isProduction) {
    return "test";
  }

  // Dev/staging-only lever (ADR-009): honored outside production, and inside
  // production only while the offline local-fallback posture is active.
  // Production + postgres (live users) refuses it — no auto-enable.
  if (process.env.OTP_TEST_MODE === "true") {
    return getActiveDataAdapter() === "local-fallback" ? "test" : "refused";
  }

  const provider = (process.env.SMS_PROVIDER || "mock").toLowerCase();
  const hasCredentials = Boolean(process.env.SMS_API_KEY);
  return provider !== "mock" && hasCredentials ? "live" : "refused";
}

export interface OtpSendResult {
  success: boolean;
  message: string;
  testOtp?: string;
}

/**
 * Issues a fresh OTP for `phoneNumber` and selects the delivery transport.
 * Throws OtpDeliveryError for an invalid number or any failed production
 * posture — callers (the /api/auth/otp/send route) map code+status verbatim
 * onto the response envelope. On any delivery failure NO code is left in the
 * OTP cache, so a refused send can never be "completed" by a guessable code.
 */
export async function generateAndSendOtp(phoneNumber: string): Promise<OtpSendResult> {
  // Normalize 10-digit Indian phone number
  const cleanNumber = phoneNumber.replace(/\D/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    // Kept on the historical envelope (400 OTP_FAILED) for client compat.
    throw new OtpDeliveryError("OTP_FAILED", 400, "Invalid 10-digit Indian mobile number.");
  }

  const transport = resolveOtpTransportMode();

  if (transport === "refused") {
    throw new OtpDeliveryError(
      "SMS_PROVIDER_NOT_CONFIGURED",
      503,
      "SMS delivery is not configured on this deployment — no verification code was issued. Configure SMS_PROVIDER + SMS_API_KEY to enable production OTP."
    );
  }

  if (transport === "test") {
    const otp = "123456";
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity
    otpCache.set(cleanNumber, { otp, expiresAt, attempts: 0 });
    return {
      success: true,
      message: "OTP sent successfully to +91-" + cleanNumber,
      testOtp: otp,
    };
  }

  // production + configured gateway: mint a random code and deliver it FIRST —
  // the cache records the code only once the adapter chain accepted the send,
  // so a refused/failed delivery can never be answered with a valid code.
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const dispatch = await dispatchSms({
    to: "+91" + cleanNumber,
    body: `Your Merchant of India verification code is ${otp}`,
    reference: "auth-otp:" + cleanNumber,
    meta: { purpose: "OTP_VERIFY" },
  });
  if (!dispatch.ok) {
    const refused = dispatch.mode === "refused";
    throw new OtpDeliveryError(
      refused ? "SMS_PROVIDER_NOT_CONFIGURED" : "SMS_DISPATCH_FAILED",
      503,
      refused
        ? `SMS provider "${dispatch.provider}" cannot deliver verification codes — no code was issued. (${dispatch.reason ?? "provider unavailable"})`
        : "SMS gateway did not accept the verification code — no code was issued. Retry shortly."
    );
  }

  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity
  otpCache.set(cleanNumber, { otp, expiresAt, attempts: 0 });

  return {
    success: true,
    message: "OTP sent successfully to +91-" + cleanNumber,
    // production: never echo the secret in the response/payload stream
    testOtp: undefined,
  };
}

export async function verifyOtpCode(phoneNumber: string, code: string): Promise<boolean> {
  const cleanNumber = phoneNumber.replace(/\D/g, "").slice(-10);
  const record = otpCache.get(cleanNumber);

  if (!record) return false;

  if (Date.now() > record.expiresAt) {
    otpCache.delete(cleanNumber);
    return false;
  }

  record.attempts += 1;
  if (record.attempts > 5) {
    otpCache.delete(cleanNumber);
    return false;
  }

  if (record.otp === code.trim()) {
    otpCache.delete(cleanNumber);
    return true;
  }

  return false;
}

/** Test hook — clears the process-local OTP cache between batteries. */
export function clearOtpCache(): void {
  otpCache.clear();
}
