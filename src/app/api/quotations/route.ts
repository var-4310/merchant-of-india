import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_QUOTATIONS, IN_MEMORY_RFQS, QuotationItem } from "@/data/rfq/store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requirementId = searchParams.get("requirementId");

  let quotes = IN_MEMORY_QUOTATIONS;
  if (requirementId) {
    quotes = quotes.filter((q) => q.requirementId === requirementId);
  }

  return NextResponse.json({
    success: true,
    data: quotes,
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

    const amount = Number(quoteAmount);
    const gst = (amount * Number(gstRate)) / 100;
    const total = amount + gst;

    const newQuote: QuotationItem = {
      id: "quo-" + Date.now(),
      requirementId,
      sellerBusinessId: sellerBusinessId || "biz-" + Date.now(),
      sellerBusinessName,
      sellerPhone: sellerPhone || "+91-Seller",
      quoteAmount: amount,
      gstRate: Number(gstRate),
      gstAmount: gst,
      totalAmount: total,
      validUntil: validUntil || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      terms,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    IN_MEMORY_QUOTATIONS.unshift(newQuote);

    // Increment RFQ quote count
    const rfq = IN_MEMORY_RFQS.find((r) => r.id === requirementId);
    if (rfq) {
      rfq.quotesCount += 1;
      rfq.status = "QUOTED";
    }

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
