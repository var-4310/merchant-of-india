import { NextRequest, NextResponse } from "next/server";
import { listCatalogListings, type CatalogListingRecord } from "@/modules/listings/catalog-reads";
import { verifySessionToken } from "@/lib/auth/session";

/**
 * [Phase 1 cutover — read paths] Filtering, contact shielding, and the response
 * envelope are unchanged; the source of the unfiltered catalog moved from the
 * hardcoded static arrays to src/modules/listings/catalog-reads.ts, which
 * serves seeded PostgreSQL rows when the active adapter is postgres and the
 * historical preview/SQLite in-memory catalog otherwise.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type"); // "PRODUCT" or "SERVICE"
  const category = searchParams.get("category");
  const state = searchParams.get("state");
  const query = searchParams.get("q")?.toLowerCase().trim();

  // Check whether caller has a valid authenticated session
  const token = request.cookies.get("mo_session")?.value;
  const isAuthenticated = Boolean(token && verifySessionToken(token));

  const { source, listings } = await listCatalogListings();
  let filtered: CatalogListingRecord[] = listings;

  if (type && type !== "ALL") {
    filtered = filtered.filter((item) => item.type.toUpperCase() === type.toUpperCase());
  }

  if (category && category !== "all" && category !== "All") {
    const catLower = category.toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.categoryName.toLowerCase() === catLower ||
        ("categorySlug" in item && item.categorySlug.toLowerCase() === catLower)
    );
  }

  if (state && state !== "all" && state !== "All India") {
    const stateLower = state.toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.state.toLowerCase() === stateLower ||
        item.state.toLowerCase().includes(stateLower) ||
        stateLower.includes(item.state.toLowerCase())
    );
  }

  if (query) {
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.businessName.toLowerCase().includes(query) ||
        item.categoryName.toLowerCase().includes(query) ||
        item.city.toLowerCase().includes(query) ||
        item.state.toLowerCase().includes(query)
    );
  }

  // Strict Server-Side Contact Shielding (Blueprint Rule #6)
  const sanitized = filtered.map((listing) => {
    if (isAuthenticated) {
      return {
        ...listing,
        contactShielded: false,
      };
    }

    // Strip private seller contact info for unauthenticated visitors
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sellerContact, ...publicListing } = listing;
    return {
      ...publicListing,
      // Provide masked representation for preview with unauthenticated notice
      maskedPhone: "+91 98••• •••••",
      maskedEmail: "••••••@" + (publicListing.businessId || "seller") + ".in",
      contactShielded: true,
      message: "Sign in with phone OTP to reveal verified seller contact details.",
    };
  });

  return NextResponse.json({
    success: true,
    data: sanitized,
    meta: {
      total: sanitized.length,
      dataAdapter: source,
      isAuthenticated,
      timestamp: new Date().toISOString(),
    },
  });
}
