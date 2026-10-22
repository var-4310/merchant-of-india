import { NextRequest, NextResponse } from "next/server";
import { SEED_LISTINGS } from "@/data/listings";
import { verifySessionToken } from "@/lib/auth/session";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const listing = SEED_LISTINGS.find((item) => item.id === id || item.slug === id);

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
    });
  }

  return NextResponse.json({
    success: true,
    data: listing,
  });
}
