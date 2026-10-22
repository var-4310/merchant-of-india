import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_RFQS, BuyRequirementItem } from "@/data/rfq/store";
import { verifySessionToken } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/session";
import { maskSellerContact, resolveDemoSession } from "@/lib/auth/demo-session";
import {
  requireRegisteredSessionUser,
  unregisteredSessionResponse,
} from "@/lib/auth/session-user";
import { getActiveDataAdapter } from "@/lib/db";
import {
  RfqServiceError,
  createPostgresRfq,
  listPostgresRfqs,
} from "@/modules/rfq/rfq-postgres";
import { notifyRfqMatch } from "@/modules/messaging/notifications";

/**
 * [Phase-1.5 write cutover — Agent A5] Adapter-branded RFQ feed + creation.
 * Local-fallback (offline SQLite bundle / preview posture) keeps the historical
 * in-memory demo behavior byte-identical — including the cookie-less guest
 * buyer semantics of the demo POST; the postgres adapter serves seeded table
 * rows, inserts real `buy_requirements` rows and gates posting behind a real
 * session (see src/modules/rfq/rfq-postgres.ts + docs/DECISIONS.md ADR-006).
 */

/** RFQ feed/fetch rows as they may leave for the browser (shield flag added). */
type ShieldedRfqPayload = BuyRequirementItem & { contactShielded: boolean };

/**
 * [D2 / ADR-008] Browser-safe RFQ payload, mirroring the F-001 quotation
 * shield and the /search contact shield. The buyer's private phone number is
 * harvestable buyer PII on the otherwise-public requirements feed, so it
 * travels ONLY when the session may see it:
 *   - the owning buyer (their own requirement rows), or
 *   - an ADMIN/STAFF platform session.
 * Every other requester — anonymous visitors, matching sellers, foreign
 * buyers — receives the masked shield form "+91 98••• •••••" with
 * contactShielded:true (the buyer NAME and business context stay public for
 * matching). The mask reuses the module-wide maskSellerContact implementation —
 * one masking vocabulary across quotations GET/POST/PATCH and the RFQ feed.
 */
function buildRfqPayload(rfq: BuyRequirementItem, sessionUser: SessionUser | null): ShieldedRfqPayload {
  if (sessionUser) {
    if (sessionUser.role === "ADMIN" || sessionUser.role === "STAFF") {
      return { ...rfq, contactShielded: false };
    }
    if (rfq.buyerId === sessionUser.id) {
      return { ...rfq, contactShielded: false };
    }
  }
  return { ...rfq, buyerPhone: maskSellerContact(rfq.buyerPhone), contactShielded: true };
}

/**
 * GET /api/rfq feed. Recent-first in both adapters (demo store unshifts new
 * rows; DB streams ordered by createdAt desc). DB failures degrade gracefully
 * to the demo feed — never a 500 on the public surface (A1 resilience rule).
 * [D2 / ADR-008] Every returned row is assembled by buildRfqPayload(): the
 * session identity decides raw-vs-masked buyer contact (own RFQs + platform
 * roles unmasked; anonymous / foreign sessions always masked). An arg-less
 * call (legacy test/app compat) is treated as an anonymous requester.
 */
export async function GET(request?: NextRequest) {
  const sessionUser: SessionUser | null = request ? resolveDemoSession(request).user : null;

  if (getActiveDataAdapter() === "postgres") {
    try {
      const rows = await listPostgresRfqs();
      return NextResponse.json({
        success: true,
        data: rows.map((rfq) => buildRfqPayload(rfq, sessionUser)),
      });
    } catch (error) {
      console.warn("[api/rfq] PostgreSQL feed read failed; serving the in-memory demo feed.", error);
    }
  }
  return NextResponse.json({
    success: true,
    data: IN_MEMORY_RFQS.map((rfq) => buildRfqPayload(rfq, sessionUser)),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      title,
      categorySlug,
      categoryName,
      description,
      quantity,
      unit,
      targetBudget,
      deliveryPincode,
      deliveryCity,
      deliveryState,
    } = body;

    if (!title || !description || !quantity || !unit || !deliveryPincode) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Required RFQ fields missing" } },
        { status: 400 }
      );
    }

    // HMAC session identity — the same single verification the demo path used
    // pre-cutover; `verifySessionToken` is the postgres POST gate (ADR-006).
    // Kept verbatim so the local-fallback row identity (guest ids etc.) stays
    // byte-identical; resolveDemoSession below feeds only the response shield.
    const token = request.cookies.get("mo_session")?.value;
    const user = token ? verifySessionToken(token) : null;

    if (getActiveDataAdapter() === "postgres") {
      // [D4-b / ADR-009] A validly-signed cookie whose `users` row is gone
      // (deleted account / stale cookie) cannot bind the
      // BuyRequirement.buyerId foreign key — answer the canonical clean 401
      // instead of letting the insert fail as a P2003 500. The check runs
      // only for real cookie sessions (anonymous probes keep their original
      // ladder below) and only in the postgres posture (helper-gated).
      if (user) {
        const registration = await requireRegisteredSessionUser(request);
        if (registration.status === "unregistered") {
          return unregisteredSessionResponse();
        }
      }
      // [A5 / Phase-1.5] Table-backed RFQ creation. The request session is the
      // buyer identity, so the ownership contract
      // BuyRequirement.buyerId === sessionUser.id holds for every row this
      // route writes; cookie-less postgres requests are 401 UNAUTHORIZED (the
      // demo-buyer fallback belongs to the local-fallback adapter only).
      try {
        const newRfq = await createPostgresRfq({
          sessionUser: user,
          title,
          categorySlug,
          categoryName,
          description,
          quantity,
          unit,
          targetBudget: targetBudget !== undefined && targetBudget !== null ? Number(targetBudget) : undefined,
          deliveryPincode,
          deliveryCity,
          deliveryState,
        });

        // [A6 / Phase 5] Fan out notifications to category-matched seller
        // businesses — recipient ids are the real DB business profile ids;
        // the notification log itself stays in-memory (A6 scope).
        notifyRfqMatch(newRfq);

        // [D2 / ADR-008] The INSERT response passes through the same shield
        // builder as the feed; the creating buyer IS the row owner, so they
        // keep their own raw contact while the payload stays builder-governed.
        return NextResponse.json({
          success: true,
          data: buildRfqPayload(newRfq, user),
        });
      } catch (error) {
        if (error instanceof RfqServiceError) {
          return NextResponse.json(
            { success: false, error: { code: error.code, message: error.message } },
            { status: error.status }
          );
        }
        // [D5] Full trace stays server-side; the envelope never echoes
        // driver/library internals to the client.
        console.error("[api/rfq] POST (postgresql) failed:", error);
        return NextResponse.json(
          { success: false, error: { code: "SERVER_ERROR", message: "Failed to create RFQ" } },
          { status: 500 }
        );
      }
    }

    // --- local-fallback demo path: byte-identical pre-cutover behavior ---
    const newRfq: BuyRequirementItem = {
      id: "rfq-" + Date.now(),
      buyerId: user?.id || "guest-buyer-" + Math.floor(Math.random() * 1000),
      buyerName: user?.fullName || "Verified Buyer",
      buyerPhone: user?.phoneNumber || "+91-Verified",
      title,
      categorySlug: categorySlug || "general",
      categoryName: categoryName || "General Goods",
      description,
      quantity: Number(quantity),
      unit,
      targetBudget: targetBudget ? Number(targetBudget) : undefined,
      deliveryPincode,
      deliveryCity: deliveryCity || "Pan-India",
      deliveryState: deliveryState || "All India",
      status: "OPEN",
      quotesCount: 0,
      createdAt: new Date().toISOString(),
    };

    IN_MEMORY_RFQS.unshift(newRfq);

    // [A6 / Phase 5] Fan out notifications to category-matched seller
    // businesses — "New buy requirement matches your catalog" (in-app +
    // provider-adapter SMS channel; duplicates suppressed by dedupe key).
    notifyRfqMatch(newRfq);

    // [D2 / ADR-008] Demo-path INSERT responses pass through the same shield
    // builder as the feed. The demo-preview session resolution applies here so
    // a cookie-less preview poster (the designated demo buyer) keeps their own
    // raw contact — same rules as the demo GET feed; the builder only ever
    // adds the shield vocabulary to authorized rows.
    const { user: demoExposureUser } = resolveDemoSession(request);
    return NextResponse.json({
      success: true,
      data: buildRfqPayload(newRfq, demoExposureUser),
    });
  } catch (error) {
    // [D5] Full trace stays server-side; the envelope never echoes
    // driver/library internals to the client.
    console.error("[api/rfq] POST failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create RFQ" } },
      { status: 500 }
    );
  }
}
