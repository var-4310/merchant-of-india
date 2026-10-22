import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { SessionUser } from "@/lib/auth/session";
import { verifySessionToken } from "@/lib/auth/session";
import { getActiveDataAdapter, prisma } from "@/lib/db";

/**
 * [D4-b / ADR-009 — A3 agent] The `users` table is the FK authority the rest
 * of the platform writes against (BuyRequirement.buyerId, Message.senderId,
 * Conversation.buyerUserId, BusinessProfile.userId...). A phone-OTP verify
 * previously minted session ids (`usr_<phone>`) that did NOT exist in that
 * table in the postgres posture, so messaging 401'd fresh users and RFQ
 * writes died on P2003 foreign-key errors. This module makes the POSTGRES
 * verify path register the caller (bcrypt-free phone truth: the user just
 * proved the number via OTP), while the local-fallback preview posture keeps
 * its byte-identical demo mint (no DB upsert, demo buyer semantics).
 */

/** Sensible default display name when a login request omits one. */
const DEFAULT_DISPLAY_NAME = "Registered User";

/** Stable id derivation from the sanitized 10-digit phone (e.g. usr_9876543210). */
export function deriveOtpSessionUserId(cleanNumber: string): string {
  return "usr_" + cleanNumber;
}

function sessionUserFromDbRow(row: {
  id: string;
  phoneNumber: string;
  fullName: string;
  role: string;
}): SessionUser {
  const role: SessionUser["role"] =
    row.role === "SELLER" || row.role === "ADMIN" || row.role === "STAFF" ? row.role : "BUYER";
  return {
    id: row.id,
    phoneNumber: row.phoneNumber,
    fullName: row.fullName && row.fullName.trim() ? row.fullName : DEFAULT_DISPLAY_NAME,
    role,
  };
}

export interface UpsertedIdentityResult {
  user: SessionUser;
  /** true when this verify created the user row (vs an existing one). */
  created: boolean;
}

/**
 * Registers or refreshes the caller's identity after a successful OTP verify
 * (postgres posture). The phone number is the natural key:
 *  1. an existing row owning that phone keeps its SEMANTIC id (seed ids like
 *     `usr_buyer_delhi` stay canonical) — the returned session identity is the
 *     row truth (id / fullName / role) so the minted session is always
 *     FK-resolvable and ownership-compatible; `phoneVerified` is flipped to
 *     true only when it was false (already-verified seed rows are left
 *     untouched — no `updatedAt` churn);
 *  2. a new phone inserts `usr_<10-digit phone>` with phoneVerified=true,
 *     the requested fullName (or "Registered User"), role BUYER (new accounts
 *     begin as buyers);
 *  3. a concurrent-duplicate insert (P2002 on the phoneNumber unique key)
 *     falls back to the winner row rather than failing the login.
 */
export async function upsertVerifiedPhoneUser(
  cleanNumber: string,
  requestedFullName?: string | null
): Promise<UpsertedIdentityResult> {
  const canonicalPhone = "+91" + cleanNumber;
  const requestedName = (requestedFullName || "").trim();

  const existing = await prisma.user.findUnique({ where: { phoneNumber: canonicalPhone } });
  if (existing) {
    // Minimal refresh: only persist a change when something actually differs,
    // so re-login on an already-verified row is a true no-op (no updatedAt
    // churn, seed rows rest byte-identical). fullName truth stays in the
    // profile: the login request never overwrites a curated display name.
    if (!existing.phoneVerified) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { phoneVerified: true },
      });
    }
    return { user: sessionUserFromDbRow(existing), created: false };
  }

  try {
    const created = await prisma.user.create({
      data: {
        id: deriveOtpSessionUserId(cleanNumber),
        phoneNumber: canonicalPhone,
        phoneVerified: true,
        fullName: requestedName || DEFAULT_DISPLAY_NAME,
        role: "BUYER",
      },
    });
    return { user: sessionUserFromDbRow(created), created: true };
  } catch (error) {
    // Unique race on phoneNumber (or on the derived id): resolve the winner
    // row instead of failing the login — the identity is the same person.
    if (typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "P2002") {
      const winner = await prisma.user.findUnique({ where: { phoneNumber: canonicalPhone } });
      if (winner) {
        if (!winner.phoneVerified) {
          await prisma.user.update({ where: { id: winner.id }, data: { phoneVerified: true } });
        }
        return { user: sessionUserFromDbRow(winner), created: false };
      }
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* requireRegisteredSessionUser — the ONE session-existence helper             */
/* -------------------------------------------------------------------------- */

export type RegisteredSessionResolution =
  | { status: "registered"; user: SessionUser }
  /** No valid `mo_session` cookie — the route's pre-existing 401 applies. */
  | { status: "unauthenticated"; user: null }
  /** Valid HMAC session whose `users` row is gone (stale/deleted account). */
  | { status: "unregistered"; user: SessionUser };

/** The single canonical "stale session" 401 message (messaging vocabulary). */
export const SESSION_USER_MISSING_MESSAGE = "Session user no longer exists";

/**
 * [D4-b] ONE adopted resolver for the write/gated routes: verifies the HMAC
 * `mo_session` identity AND — in the postgres posture — that the minted
 * session user still exists in the `users` table, so routes answer a clean
 * 401 instead of a P2003 foreign-key 500.
 *
 * Adapter-gated by design (ADR-009): the DB existence check runs ONLY while
 * `getActiveDataAdapter() === "postgres"`. The local-fallback preview posture
 * (offline SQLite bundle / in-memory demo store) never gains an existence
 * gate — demo sessions (`usr_buyer_delhi` cookie-less affordance, guest
 * sends) must stay byte-identical, and its freshly minted `usr_<phone>`
 * tokens deliberately have no row in the demo contract.
 *
 * DB unavailability inside the postgres posture degrades to "registered"
 * (the pre-existing adapter-resilience posture — unreachable PostgreSQL must
 * not lock out write paths; the downstream FK insert still fails closed with
 * the usual 5xx envelopes in that outage window).
 */
export async function requireRegisteredSessionUser(request: NextRequest): Promise<RegisteredSessionResolution> {
  const token = request.cookies.get("mo_session")?.value;
  const sessionUser = token ? verifySessionToken(token) : null;
  if (!sessionUser) {
    return { status: "unauthenticated", user: null };
  }
  if (getActiveDataAdapter() !== "postgres") {
    return { status: "registered", user: sessionUser };
  }
  try {
    const row = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true },
    });
    if (!row) return { status: "unregistered", user: sessionUser };
  } catch (error) {
    console.warn("[auth/session-user] user-existence check degraded (DB unreachable):", error);
  }
  return { status: "registered", user: sessionUser };
}

/**
 * Standard 401 envelope for the registered-session gate — one shape across
 * the adopting routes (messages / rfq).
 */
export function unregisteredSessionResponse(): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: { code: "UNAUTHORIZED", message: SESSION_USER_MISSING_MESSAGE },
    },
    { status: 401 }
  );
}
