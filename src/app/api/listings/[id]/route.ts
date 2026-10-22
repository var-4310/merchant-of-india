import { NextRequest, NextResponse } from "next/server";
import { findCatalogListing } from "@/modules/listings/catalog-reads";
import { verifySessionToken } from "@/lib/auth/session";

/**
 * [Phase 1 cutover — read paths] Detail lookup first hits the seeded
 * PostgreSQL catalog when the active adapter is postgres (matches by listing id
 * or slug), falling back to the legacy static source on a miss. Contact
 * shielding behavior is identical in both modes (Blueprint rule #6).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { source, listing } = await findCatalogListing(id);

  if (!listing) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Listing not found" } },
      { status: 404 }
    );
  }

  // Check auth session
  const token = request.cookies.get("mo_session")?.value;
  const isAuthenticated = Boolean(token && verifySessionToken(token));

  if (!isAuthenticated) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sellerContact, ...publicListing } = listing;
    return NextResponse.json({
      success: true,
      data: {
        ...publicListing,
        contactShielded: true,
      },
      meta: {
        dataAdapter: source,
        timestamp: new Date().toISOString(),
      },
    });
  }

  return NextResponse.json({
    success: true,
    data: listing,
    meta: {
      dataAdapter: source,
      timestamp: new Date().toISOString(),
    },
  });
}
