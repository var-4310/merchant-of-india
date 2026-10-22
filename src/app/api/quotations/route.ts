import { NextRequest, NextResponse } from "next/server";
import {
  IN_MEMORY_QUOTATIONS,
  IN_MEMORY_RFQS,
  computeQuotationTotals,
  transitionQuotationStatus,
  BuyRequirementItem,
  QuotationItem,
  QuotationStatus,
} from "@/data/rfq/store";
import { PREVIEW_SUPPLIERS } from "@/data/previewCatalog";
import type { SessionUser } from "@/lib/auth/session";
import { maskSellerContact, resolveDemoSession } from "@/lib/auth/demo-session";
import { getActiveDataAdapter } from "@/lib/db";
import {
  RfqServiceError,
  applyPostgresQuotationDecision,
  createPostgresQuotation,
  listPostgresQuotations,
  resolveValidatedSessionBusinessId,
} from "@/modules/rfq/rfq-postgres";
import { notifyQuotationDecision, notifyQuotationReceived } from "@/modules/messaging/notifications";

type QuotationPayload = QuotationItem & { contactShielded: boolean };

/**
 * [ADR-008 — contact-shield exposure session] In PG mode a session's
 * `businessId` claim may unlock seller contact only when the claimed profile
 * exists AND is owned by the session user (validated server-side). Anything
 * else falls back to buyer posture: the claim is stripped below so the
 * F-001 builder can never unmask a business the caller does not represent.
 * The demo adapter keeps the lightweight comparison (see ADR-006).
 */
async function effectiveExposureUser(user: SessionUser | null): Promise<SessionUser | null> {
  if (!user?.businessId || getActiveDataAdapter() !== "postgres") return user;
  const validatedBusinessId = await resolveValidatedSessionBusinessId(user);
  return validatedBusinessId ? user : { ...user, businessId: undefined };
}

/**
 * [F-001] Browser-safe quotation payload per docs/API_CONTRACTS.md §2.5.
 * Seller contact details (phone today; email when the schema grows one) travel
 * only when the resolved session is authorized to see them:
 *   - the buyer who owns the parent RFQ,
 *   - the seller business that submitted the bid (own quotation),
 *   - an ADMIN/STAFF platform session (may see all).
 * Every other requester receives fully usable commercial comparison data
 * (amounts, GST breakdown, terms, supplier business name) with the private
 * seller contact masked to the project-wide shield form "+91 98••• •••••".
 * [ADR-008] This is now the single F-001 pass for the quotation module's
 * GET *and* POST|PATCH responses: write responses route through the exact
 * same rule set (owner-of-RFQ / quoting-business / ADMIN-STAFF unlock; all
 * other callers — including any session that merely NAMES a business — stay
 * masked), so no response channel exposes more than the GET feed would.
 * Shared verbatim across both adapters: the PostgreSQL read service returns
 * the identical row shape plus the parent-RFQ index this sanitizer needs.
 */
function buildQuotationPayload(
  quote: QuotationItem,
  rfqIndex: ReadonlyMap<string, BuyRequirementItem>,
  sessionUser: SessionUser | null
): QuotationPayload {
  if (!sessionUser) {
    return { ...quote, sellerPhone: maskSellerContact(quote.sellerPhone), contactShielded: true };
  }
  if (sessionUser.role === "ADMIN" || sessionUser.role === "STAFF") {
    return { ...quote, contactShielded: false };
  }
  // The quoting business may inspect the contact details of its own bid.
  if (sessionUser.businessId && sessionUser.businessId === quote.sellerBusinessId) {
    return { ...quote, contactShielded: false };
  }
  // Only the buyer who owns the parent RFQ unlocks direct contact details.
  const parentRfq = rfqIndex.get(quote.requirementId);
  if (parentRfq && parentRfq.buyerId === sessionUser.id) {
    return { ...quote, contactShielded: false };
  }
  return { ...quote, sellerPhone: maskSellerContact(quote.sellerPhone), contactShielded: true };
}

/**
 * [F-001] Contact-shielded quotation feed. The session is read from the HMAC
 * `mo_session` cookie (or the demo-preview buyer while the in-memory store is
 * the active adapter — see src/lib/auth/demo-session.ts), and each row is
 * masked or unmasked per the rules in buildQuotationPayload().
 * [Phase-1.5] Under the postgres adapter rows come from the `quotations`
 * table (meta.total = DB count vs store count in demo mode; every other field
 * identical); DB failures degrade gracefully to the demo store, never a 500.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requirementId = searchParams.get("requirementId");
  const status = searchParams.get("status");

  interface QuotationFeedSource {
    quotes: QuotationItem[];
    rfqIndex: Map<string, BuyRequirementItem>;
    total: number;
    pending: number;
    accepted: number;
    rejected: number;
  }

  let feed: QuotationFeedSource;
  if (getActiveDataAdapter() === "postgres") {
    try {
      const db = await listPostgresQuotations({ requirementId, status });
      feed = {
        quotes: db.quotes,
        rfqIndex: db.rfqIndex,
        total: db.meta.total,
        pending: db.meta.pending,
        accepted: db.meta.accepted,
        rejected: db.meta.rejected,
      };
    } catch (error) {
      console.warn(
        "[api/quotations] PostgreSQL quotation feed failed; serving the in-memory demo feed.",
        error
      );
      feed = collectDemoFeed(requirementId, status);
    }
  } else {
    feed = collectDemoFeed(requirementId, status);
  }

  const { user: sessionUser } = resolveDemoSession(request);
  const exposureUser = await effectiveExposureUser(sessionUser);
  const data = feed.quotes.map((q) => buildQuotationPayload(q, feed.rfqIndex, exposureUser));

  return NextResponse.json({
    success: true,
    data,
    meta: {
      total: feed.total,
      pending: feed.pending,
      accepted: feed.accepted,
      rejected: feed.rejected,
      contactShieldedCount: data.filter((q) => q.contactShielded).length,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Historical in-memory source for the demo adapter / DB-failure fallback.
 * Byte-identical to the pre-cutover handler: rows filtered in place, meta
 * counts reported over the whole store (meta.total is the store count).
 */
function collectDemoFeed(
  requirementId?: string | null | undefined,
  status?: string | null | undefined
): {
  quotes: QuotationItem[];
  rfqIndex: Map<string, BuyRequirementItem>;
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
} {
  let quotes = IN_MEMORY_QUOTATIONS;
  if (requirementId) {
    quotes = quotes.filter((q) => q.requirementId === requirementId);
  }
  if (status) {
    quotes = quotes.filter((q) => q.status === status);
  }
  return {
    quotes,
    rfqIndex: new Map(IN_MEMORY_RFQS.map((rfq) => [rfq.id, rfq])),
    total: IN_MEMORY_QUOTATIONS.length,
    pending: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "PENDING").length,
    accepted: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "ACCEPTED").length,
    rejected: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "REJECTED").length,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      requirementId,
      sellerBusinessId,
      sellerBusinessName,
      sellerPhone,
      quoteAmount,
      gstRate = 18,
      validUntil,
      terms,
    } = body;

    if (!requirementId || !sellerBusinessName || !quoteAmount || !terms) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing quote information" } },
        { status: 400 }
      );
    }

    if (getActiveDataAdapter() === "postgres") {
      // [A5 / Phase-1.5] Table-backed quotation submission: server-computed
      // GST, DB-level duplicate-bid guard (409 DUPLICATE_QUOTATION) and the
      // RFQ-not-active gate (awarded/closed → 409 RFQ_NOT_ACTIVE) with the
      // exact demo ladder. Seller identity resolves from the ownership-
      // validated session business → sellerBusinessId → business-name match;
      // an unattributable bid is a 400 rather than a fabricated foreign key.
      // [ADR-008] Registered-buyer gate: cookie-less submissions are refused
      // 401 UNAUTHORIZED by the service (no anonymous write ever happens).
      const { user: sessionUser } = resolveDemoSession(request);
      try {
        const { quotation, rfq } = await createPostgresQuotation({
          requirementId: String(requirementId),
          sellerBusinessId: sellerBusinessId ? String(sellerBusinessId) : undefined,
          sellerBusinessName: String(sellerBusinessName),
          sellerPhone: sellerPhone ? String(sellerPhone) : undefined,
          quoteAmount: Number(quoteAmount),
          gstRate: Number(gstRate),
          validUntil: validUntil ? String(validUntil) : undefined,
          terms: String(terms),
          sessionUser,
        });

        // [A6 / Phase 5] Notify the RFQ owner buyer that a new quotation
        // arrived (raw payloads — SMS routing reads the buyer contact; the
        // in-memory notification log is server-side only).
        notifyQuotationReceived(quotation, rfq);

        // [ADR-008] The submission response travels through the exact F-001
        // masking pass the GET feed uses: only the quoting business itself,
        // the RFQ owner, or ADMIN/STAFF receive raw seller contact — every
        // other caller (including one that merely NAMES a business) gets the
        // masked shield form with contactShielded:true.
        return NextResponse.json({
          success: true,
          data: buildQuotationPayload(
            quotation,
            new Map([[rfq.id, rfq]]),
            await effectiveExposureUser(sessionUser)
          ),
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
        console.error("[api/quotations] POST (postgresql) failed:", error);
        return NextResponse.json(
          { success: false, error: { code: "SERVER_ERROR", message: "Failed to submit quotation" } },
          { status: 500 }
        );
      }
    }

    // --- local-fallback demo path: byte-identical pre-cutover behavior ---
    const rfq = IN_MEMORY_RFQS.find((r) => r.id === requirementId);
    if (!rfq) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Requirement not found" } },
        { status: 404 }
      );
    }
    if (rfq.status === "ACCEPTED" || rfq.status === "CLOSED") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RFQ_NOT_ACTIVE",
            message: `Requirement is ${rfq.status}; new quotations can no longer be submitted`,
          },
        },
        { status: 409 }
      );
    }

    // Duplicate guard: the same business may hold only one active bid per requirement.
    const duplicate = IN_MEMORY_QUOTATIONS.find(
      (q) => q.requirementId === requirementId && q.status === "PENDING" && q.sellerBusinessName === sellerBusinessName
    );
    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "DUPLICATE_QUOTATION",
            message: "A pending quotation from this business already exists for this requirement",
          },
        },
        { status: 409 }
      );
    }

    // Server-side GST math keeps every persisted quote's invoice breakdown consistent.
    const totals = computeQuotationTotals(Number(quoteAmount), Number(gstRate));

    const normalizedSeller = String(sellerBusinessName).toLowerCase().trim();
    const matchedSupplier = PREVIEW_SUPPLIERS.find(
      (s) =>
        s.name.toLowerCase().trim() === normalizedSeller ||
        normalizedSeller.includes(s.name.toLowerCase().trim()) ||
        s.name.toLowerCase().trim().includes(normalizedSeller)
    );

    const newQuote: QuotationItem = {
      id: "quo-" + Date.now(),
      requirementId,
      sellerBusinessId: sellerBusinessId || matchedSupplier?.id || "biz-" + Date.now(),
      sellerBusinessName,
      sellerPhone: sellerPhone || "+91-Seller",
      quoteAmount: totals.quoteAmount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.totalAmount,
      validUntil: validUntil || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      terms,
      status: "PENDING",
      sellerVerified: Boolean(matchedSupplier?.verified),
      createdAt: new Date().toISOString(),
    };

    IN_MEMORY_QUOTATIONS.unshift(newQuote);

    // Increment RFQ quote count and advance OPEN -> QUOTED
    rfq.quotesCount += 1;
    if (rfq.status === "OPEN") rfq.status = "QUOTED";

    // [A6 / Phase 5] Notify the RFQ owner buyer that a new quotation arrived.
    notifyQuotationReceived(newQuote, rfq);

    // [ADR-008] Demo-path POST responses pass through the same F-001 masking
    // builder as the GET feed and the postgres route (owner-of-RFQ /
    // quoting-business / ADMIN-STAFF unlock; everyone else masked).
    const { user: demoSessionUser } = resolveDemoSession(request);
    return NextResponse.json({
      success: true,
      data: buildQuotationPayload(newQuote, new Map([[rfq.id, rfq]]), demoSessionUser),
    });
  } catch (error) {
    // [D5] Full trace stays server-side; the envelope never echoes
    // driver/library internals to the client.
    console.error("[api/quotations] POST failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to submit quotation" } },
      { status: 500 }
    );
  }
}

/**
 * Buyer decision endpoint: PENDING -> ACCEPTED | REJECTED, persisted per the
 * active adapter (demo store or the SERIALIZABLE PostgreSQL transaction).
 *
 * [F-002] Session ownership gate (checked after request-shape validation and
 * before any state mutation).
 * - A real `mo_session` cookie is resolved via HMAC verification; the session's
 *   buyer must own the parent RFQ (ADMIN/STAFF may always act). A wrong-owner
 *   session is refused with 403 FORBIDDEN in every environment — a demo
 *   identity is never substituted for a real, non-owning session.
 * - Demo/preview affordance: while the lightweight in-memory quotation store is
 *   the ACTIVE data adapter (local offline SQLite bundle resolved by
 *   src/lib/db.ts → getActiveDataAdapter() === "local-fallback") and the
 *   runtime is not production, a cookie-less requester is resolved as the
 *   designated demo buyer (seed user `usr_buyer_delhi`) by
 *   resolveDemoSession(), so the preview matrix keeps working without an
 *   account. When a real PostgreSQL adapter is live this fallback deactivates
 *   cleanly and cookie-less requests receive 401 UNAUTHORIZED.
 * - [Phase-1.5] Postgres decisions run inside a SERIALIZABLE transaction
 *   (src/modules/rfq/rfq-postgres.ts): a concurrent second award for the same
 *   requirement aborts as 409 QUOTE_ALREADY_ACCEPTED, never a silent
 *   overwrite; award state lives on quotations.status with the payload tier
 *   derived (ADR-006), keeping the response contract identical.
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const quotationId = body.quotationId || body.id;
    const rawAction = body.action as string | undefined;
    const nextStatus: QuotationStatus | undefined =
      body.status ||
      (rawAction ? (rawAction.toUpperCase() === "ACCEPT" ? "ACCEPTED" : rawAction.toUpperCase() === "REJECT" ? "REJECTED" : undefined) : undefined);

    if (!quotationId || !nextStatus) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "quotationId and status (or action) are required" } },
        { status: 400 }
      );
    }
    if (nextStatus !== "ACCEPTED" && nextStatus !== "REJECTED") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "status must be ACCEPTED or REJECTED" } },
        { status: 400 }
      );
    }

    // [F-002] Authentication gate BEFORE any state mutation.
    const { user: sessionUser } = resolveDemoSession(request);
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Sign in to act on quotations" } },
        { status: 401 }
      );
    }

    if (getActiveDataAdapter() === "postgres") {
      // [A5 / Phase-1.5] Ownership (404/403) and lifecycle (409) checks run
      // transactionally under SERIALIZABLE isolation — see the module.
      try {
        const result = await applyPostgresQuotationDecision({
          quotationId: String(quotationId),
          nextStatus,
          sessionUser,
        });

        // [A6 / Phase 5] Notify the seller business about the award / rejection.
        notifyQuotationDecision(result.quotation, result.rfq);

        // [ADR-008] Decision responses route through the exact F-001 masking
        // pass the GET feed uses — the decision ladder (only the requirement
        // owner or ADMIN/STAFF reach 200) means the owner sees their unlocked
        // seller contact for the award they just registered, consistent with
        // their GET feed; every payload is still assembled by the same builder.
        const exposureUser = await effectiveExposureUser(sessionUser);
        return NextResponse.json({
          success: true,
          data: {
            quotation: buildQuotationPayload(
              result.quotation,
              new Map([[result.rfq.id, result.rfq]]),
              exposureUser
            ),
            requirement: result.rfq,
          },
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
        console.error("[api/quotations] PATCH (postgresql) failed:", error);
        return NextResponse.json(
          { success: false, error: { code: "SERVER_ERROR", message: "Failed to update quotation" } },
          { status: 500 }
        );
      }
    }

    // --- local-fallback demo path: byte-identical pre-cutover behavior ---
    const quote = IN_MEMORY_QUOTATIONS.find((q) => q.id === quotationId);
    if (!quote) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Quotation not found" } },
        { status: 404 }
      );
    }

    // Ownership / authorization check on the RFQ this quote answers.
    const rfq = IN_MEMORY_RFQS.find((r) => r.id === quote.requirementId);
    if (!rfq) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Parent requirement not found" } },
        { status: 404 }
      );
    }
    const isPlatformPrivileged = sessionUser.role === "ADMIN" || sessionUser.role === "STAFF";
    if (!isPlatformPrivileged && sessionUser.id !== rfq.buyerId) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only the requirement owner can act on this quotation" } },
        { status: 403 }
      );
    }

    const result = transitionQuotationStatus(quotationId, nextStatus);
    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: { code: result.code, message: result.message } },
        { status: 409 }
      );
    }

    // [A6 / Phase 5] Notify the seller business about the award / rejection.
    notifyQuotationDecision(result.quotation, result.rfq);

    // [ADR-008] Demo-path PATCH responses pass through the same F-001 masking
    // builder as the GET feed (decision callers are the requirement owner or
    // ADMIN/STAFF, so the payload is unlocked for them — same rules, same
    // `contactShielded` vocabulary).
    return NextResponse.json({
      success: true,
      data: {
        quotation: buildQuotationPayload(result.quotation, new Map([[rfq.id, rfq]]), sessionUser),
        requirement: result.rfq,
      },
    });
  } catch (error) {
    // [D5] Full trace stays server-side; the envelope never echoes
    // driver/library internals to the client.
    console.error("[api/quotations] PATCH failed:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update quotation" } },
      { status: 500 }
    );
  }
}
