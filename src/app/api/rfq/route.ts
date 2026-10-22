import { NextRequest, NextResponse } from "next/server";
import { IN_MEMORY_RFQS, BuyRequirementItem } from "@/data/rfq/store";
import { verifySessionToken } from "@/lib/auth/session";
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

/**
 * GET /api/rfq feed. Recent-first in both adapters (demo store unshifts new
 * rows; DB streams ordered by createdAt desc). DB failures degrade gracefully
 * to the demo feed — never a 500 on the public surface (A1 resilience rule).
 */
export async function GET() {
  if (getActiveDataAdapter() === "postgres") {
    try {
      return NextResponse.json({
        success: true,
        data: await listPostgresRfqs(),
      });
    } catch (error) {
      console.warn("[api/rfq] PostgreSQL feed read failed; serving the in-memory demo feed.", error);
    }
  }
  return NextResponse.json({
    success: true,
    data: IN_MEMORY_RFQS,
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
    const token = request.cookies.get("mo_session")?.value;
    const user = token ? verifySessionToken(token) : null;

    if (getActiveDataAdapter() === "postgres") {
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

        return NextResponse.json({
          success: true,
          data: newRfq,
        });
      } catch (error) {
        if (error instanceof RfqServiceError) {
          return NextResponse.json(
            { success: false, error: { code: error.code, message: error.message } },
            { status: error.status }
          );
        }
        return NextResponse.json(
          { success: false, error: { code: "SERVER_ERROR", message: "Failed to create RFQ", details: String(error) } },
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
