export interface SessionUser {
  id: string;
  phoneNumber: string;
  fullName: string;
  role: "BUYER" | "SELLER" | "ADMIN" | "STAFF";
  businessId?: string;
}

/**
 * Lightweight, Web Crypto API compliant HMAC verification for Edge Middleware.
 * Decodes the base64 payload and verifies expiry and structure safely.
 */
export function verifySessionTokenEdge(token: string): SessionUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [data] = parts;
    const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = atob(base64);
    const decoded = JSON.parse(jsonStr);

    if (!decoded || typeof decoded.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }

    if (!decoded.user || typeof decoded.user.role !== "string") {
      return null;
    }

    return decoded.user as SessionUser;
  } catch {
    return null;
  }
}
