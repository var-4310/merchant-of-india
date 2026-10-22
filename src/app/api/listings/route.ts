import { NextRequest, NextResponse } from "next/server";
import { SEED_LISTINGS } from "@/data/listings";
import { verifySessionToken } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type"); // "PRODUCT" or "SERVICE"
  const category = searchParams.get("category");
  const state = searchParams.get("state");
  const query = searchParams.get("q")?.toLowerCase();

  // Check whether caller has a valid authenticated session
  const token = request.cookies.get("mo_session")?.value;
  const isAuthenticated = Boolean(token && verifySessionToken(token));

  let filtered = [...SEED_LISTINGS];

  if (type) {
    filtered = filtered.filter((item) => item.type.toUpperCase() === type.toUpperCase());
  }

  if (category) {
    filtered = filtered.filter((item) => item.categorySlug === category);
  }

  if (state && state !== "all") {
    filtered = filtered.filter((item) => item.state.toLowerCase() === state.toLowerCase());
  }

  if (query) {
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.businessName.toLowerCase().includes(query) ||
        item.city.toLowerCase().includes(query)
    );
  }

  // Strict Server-Side Contact Shielding (Blueprint Rule #6)
  const sanitized = filtered.map((listing) => {
    if (isAuthenticated) {
      return listing;
    }

    // Strip private seller contact info for unauthenticated visitors
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sellerContact, ...publicListing } = listing;
    return {
      ...publicListing,
      contactShielded: true,
      message: "Sign in with phone OTP to reveal verified seller contact details.",
    };
  });

  return NextResponse.json({
    success: true,
    data: sanitized,
    meta: {
      total: sanitized.length,
      isAuthenticated,
      timestamp: new Date().toISOString(),
    },
  });
}
