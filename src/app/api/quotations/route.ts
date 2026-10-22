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
import { notifyQuotationDecision, notifyQuotationReceived } from "@/modules/messaging/notifications";

type QuotationPayload = QuotationItem & { contactShielded: boolean };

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
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requirementId = searchParams.get("requirementId");
  const status = searchParams.get("status");

  let quotes = IN_MEMORY_QUOTATIONS;
  if (requirementId) {
    quotes = quotes.filter((q) => q.requirementId === requirementId);
  }
  if (status) {
    quotes = quotes.filter((q) => q.status === status);
  }

  const { user: sessionUser } = resolveDemoSession(request);
  const rfqIndex = new Map(IN_MEMORY_RFQS.map((rfq) => [rfq.id, rfq]));
  const data = quotes.map((q) => buildQuotationPayload(q, rfqIndex, sessionUser));

  return NextResponse.json({
    success: true,
    data,
    meta: {
      total: IN_MEMORY_QUOTATIONS.length,
      pending: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "PENDING").length,
      accepted: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "ACCEPTED").length,
      rejected: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "REJECTED").length,
      contactShieldedCount: data.filter((q) => q.contactShielded).length,
      timestamp: new Date().toISOString(),
    },
  });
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

    return NextResponse.json({
      success: true,
      data: newQuote,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to submit quotation", details: String(error) } },
      { status: 500 }
    );
  }
}

/**
 * Buyer decision endpoint: PENDING -> ACCEPTED | REJECTED, persisted in the store.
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

    return NextResponse.json({
      success: true,
      data: {
        quotation: result.quotation,
        requirement: result.rfq,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update quotation", details: String(error) } },
      { status: 500 }
    );
  }
}
