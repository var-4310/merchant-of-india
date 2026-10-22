import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_RFQS, BuyRequirementItem } from "@/data/rfq/store";
import { verifySessionToken } from "@/lib/auth/session";
import { notifyRfqMatch } from "@/modules/messaging/notifications";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: IN_MEMORY_RFQS,
  });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("mo_session")?.value;
    const user = token ? verifySessionToken(token) : null;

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

    return NextResponse.json({
      success: true,
      data: newRfq,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create RFQ", details: String(error) } },
      { status: 500 }
    );
  }
}
