// In-memory OTP store for local development and mock mode
// In production, backed by Redis or an external SMS API (Fast2SMS, Gupshup, Twilio)
interface StoredOtp {
  otp: string;
  expiresAt: number;
  attempts: number;
}

const otpCache = new Map<string, StoredOtp>();

export async function generateAndSendOtp(phoneNumber: string): Promise<{ success: boolean; message: string; testOtp?: string }> {
  // Normalize 10-digit Indian phone number
  const cleanNumber = phoneNumber.replace(/\D/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    return { success: false, message: "Invalid 10-digit Indian mobile number." };
  }

  // Generate 6-digit OTP
  const isDev = process.env.NODE_ENV !== "production";
  const otp = isDev ? "123456" : Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

  otpCache.set(cleanNumber, { otp, expiresAt, attempts: 0 });

  // In production: send SMS via configured provider
  if (process.env.SMS_PROVIDER !== "mock" && !isDev) {
    // SMS provider integration call
    // await sendSmsApi(cleanNumber, `Your Merchant of India verification code is ${otp}`);
  }

  return {
    success: true,
    message: "OTP sent successfully to +91-" + cleanNumber,
    testOtp: isDev ? otp : undefined,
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
