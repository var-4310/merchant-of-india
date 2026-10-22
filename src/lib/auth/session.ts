import crypto from "crypto";

export interface SessionUser {
  id: string;
  phoneNumber: string;
  fullName: string;
  role: "BUYER" | "SELLER" | "ADMIN" | "STAFF";
  businessId?: string;
}

const AUTH_SECRET = process.env.AUTH_SECRET || "fallback-secret-merchant-of-india-32-chars-min";

/**
 * Creates a signed, base64-encoded token for session management.
 */
export function createSessionToken(user: SessionUser): string {
  const payload = JSON.stringify({
    user,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
  const data = Buffer.from(payload).toString("base64url");
  const signature = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(data)
    .digest("base64url");

  return `${data}.${signature}`;
}

/**
 * Validates the session token and returns the session user if valid.
 */
export function verifySessionToken(token: string): SessionUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [data, signature] = parts;
    const expectedSignature = crypto
      .createHmac("sha256", AUTH_SECRET)
      .update(data)
      .digest("base64url");

    if (signature !== expectedSignature) return null;

    const decoded = JSON.parse(Buffer.from(data, "base64url").toString("utf-8"));
    if (Date.now() > decoded.exp) return null;

    return decoded.user as SessionUser;
  } catch {
    return null;
  }
}
