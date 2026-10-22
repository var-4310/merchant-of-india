import type { NextRequest } from "next/server";
import type { SessionUser } from "@/lib/auth/session";
import { verifySessionToken } from "@/lib/auth/session";
import { getActiveDataAdapter } from "@/lib/db";

/**
 * [F-001 / F-002] Contact shielding + session arbitration helpers for the A5
 * quotations module. Private seller contact details must never reach the
 * browser without an authorized session (docs/API_CONTRACTS.md §2.5), while the
 * live demo/preview matrix still needs a workable identity for cookie-less
 * visitors. Both behaviors live here so the route handler stays pure HTTP.
 */

/** Seed user that stands in for the preview buyer identity (`prisma/seed.ts`). */
export const DEMO_PREVIEW_BUYER_ID = "usr_buyer_delhi";

const DEMO_PREVIEW_BUYER: SessionUser = {
  id: DEMO_PREVIEW_BUYER_ID,
  phoneNumber: "+919811122233",
  fullName: "Rajiv Sharma (Precision Tools Pvt Ltd)",
  role: "BUYER",
};

/** Project-wide masked-phone form (same precedent as /api/listings + /search UI). */
const SELLER_CONTACT_MASK = "+91 98••• •••••";

/**
 * [F-001] Browser-safe representation of a seller phone number, matching the
 * masking precedent in /api/listings and the /search contact shield. The first
 * two digits stay visible for UX continuity; every digit otherwise becomes a
 * bullet. Non-10-digit or junk inputs fall back to the generic mask so no raw
 * leak is possible.
 */
export function maskSellerContact(rawPhone?: string): string {
  if (!rawPhone) return SELLER_CONTACT_MASK;
  let digits = rawPhone.replace(/\D/g, "");
  if (digits.length > 10) digits = digits.slice(-10); // strip the +91 country code
  if (digits.length !== 10) return SELLER_CONTACT_MASK;
  return `+91 ${digits.slice(0, 2)}••• •••••`;
}

export interface ResolvedQuotationSession {
  user: SessionUser | null;
  /** How the identity was derived: real cookie, demo fallback, or nothing (401). */
  source: "session-cookie" | "demo-preview" | "none";
}

/**
 * [F-002] Demo/preview session resolver for quotation endpoints.
 *
 * 1. A real `mo_session` cookie always wins — HMAC-verified via
 *    `verifySessionToken()`. A wrong-owner cookie session is NEVER silently
 *    swapped for the demo identity: it flows into the route's ownership check
 *    and surfaces as 403 there, in every environment.
 * 2. Cookie-less preview requests: while the lightweight in-memory quotation
 *    store is the ACTIVE data adapter (local SQLite/offline bundle resolved by
 *    src/lib/db.ts → `getActiveDataAdapter() === "local-fallback"`) and the
 *    runtime is not production, an unauthenticated preview visitor acts as the
 *    designated demo buyer (`usr_buyer_delhi`) so the live preview matrix keeps
 *    working end-to-end for visitors without an account.
 * 3. Otherwise — a production runtime or a live PostgreSQL adapter (no SQLite
 *    fallback bundle) — this resolves to null and callers must answer 401
 *    UNAUTHORIZED. The fallback deactivates cleanly, per src/lib/db.ts.
 */
export function resolveDemoSession(request: NextRequest): ResolvedQuotationSession {
  const token = request.cookies.get("mo_session")?.value;
  const sessionUser = token ? verifySessionToken(token) : null;
  if (sessionUser) return { user: sessionUser, source: "session-cookie" };

  const isDemoStoreActive =
    getActiveDataAdapter() === "local-fallback" && process.env.NODE_ENV !== "production";
  if (isDemoStoreActive) {
    return { user: DEMO_PREVIEW_BUYER, source: "demo-preview" };
  }
  return { user: null, source: "none" };
}
