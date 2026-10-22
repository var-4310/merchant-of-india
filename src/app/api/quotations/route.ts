import { NextRequest, NextResponse } from "next/server";
import {
  IN_MEMORY_QUOTATIONS,
  IN_MEMORY_RFQS,
  computeQuotationTotals,
  transitionQuotationStatus,
  QuotationItem,
  QuotationStatus,
} from "@/data/rfq/store";
import { PREVIEW_SUPPLIERS } from "@/data/previewCatalog";
import { verifySessionToken } from "@/lib/auth/session";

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

  return NextResponse.json({
    success: true,
    data: quotes,
    meta: {
      total: IN_MEMORY_QUOTATIONS.length,
      pending: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "PENDING").length,
      accepted: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "ACCEPTED").length,
      rejected: IN_MEMORY_QUOTATIONS.filter((q) => q.status === "REJECTED").length,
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
 * Ownership: when a buyer session cookie is present, only the requirement owner may
 * act; preview/guest sessions are allowed to drive the demo matrix.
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

    const quote = IN_MEMORY_QUOTATIONS.find((q) => q.id === quotationId);
    if (!quote) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Quotation not found" } },
        { status: 404 }
      );
    }

    // Ownership / authorization check on the RFQ this quote answers.
    const rfq = IN_MEMORY_RFQS.find((r) => r.id === quote.requirementId);
    const sessionUser = (() => {
      const token = request.cookies.get("mo_session")?.value;
      return token ? verifySessionToken(token) : null;
    })();
    if (sessionUser && rfq && sessionUser.id !== rfq.buyerId) {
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
