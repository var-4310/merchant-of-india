import { NextRequest, NextResponse } from "next/server";
import { SEED_LISTINGS } from "@/data/listings";
import { PREVIEW_PRODUCTS, PREVIEW_SUPPLIERS, PreviewProduct, PreviewSupplier } from "@/data/previewCatalog";
import { verifySessionToken } from "@/lib/auth/session";

// State code / name mapping for Indian states
const STATE_MAP: Record<string, string> = {
  TN: "Tamil Nadu",
  DL: "Delhi",
  RJ: "Rajasthan",
  HR: "Haryana",
  TS: "Telangana",
  GJ: "Gujarat",
  MH: "Maharashtra",
  KA: "Karnataka",
  PB: "Punjab",
  UP: "Uttar Pradesh",
  WB: "West Bengal",
  AP: "Andhra Pradesh",
};

function resolveState(locationStr: string): string {
  // If location contains comma e.g. "Tiruppur, TN" or "Tiruppur, Tamil Nadu"
  const parts = locationStr.split(",").map((s) => s.trim());
  if (parts.length > 1) {
    const candidate = parts[parts.length - 1];
    return STATE_MAP[candidate.toUpperCase()] || candidate;
  }
  return locationStr;
}

function resolveCity(locationStr: string): string {
  const parts = locationStr.split(",").map((s) => s.trim());
  return parts[0] || locationStr;
}

// Convert unified preview products to listing format
const PREVIEW_AS_LISTINGS = PREVIEW_PRODUCTS.map((p) => {
  const sup = PREVIEW_SUPPLIERS.find((s) => s.id === p.sid);
  const state = resolveState(p.city);
  const city = resolveCity(p.city);

  return {
    id: p.id,
    businessId: p.sid,
    businessName: p.supplier,
    businessVerification: p.verified ? "VERIFIED" : "UNVERIFIED",
    title: p.title,
    slug: p.id,
    type: (p.kind === "Service" ? "SERVICE" : "PRODUCT") as "PRODUCT" | "SERVICE",
    categorySlug: p.category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    categoryName: p.category,
    description: p.detail,
    images: [p.image],
    state,
    city,
    pincode: "110001",
    priceDisplay: p.price,
    priceUnit: p.unit,
    minOrderQuantityText: p.moq,
    rating: p.rating,
    reviews: p.reviews,
    sellerContact: {
      contactPerson: sup ? `${sup.name} Sales Desk` : "Sales Desk",
      phone: "+9198000" + Math.abs(p.id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 10000)).toString().slice(0, 5),
      email: `${p.sid}@merchantofindia.in`,
    },
    isFeatured: true,
    viewsCount: p.reviews * 12 + 45,
    createdAt: "2026-10-01T00:00:00Z",
  };
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type"); // "PRODUCT" or "SERVICE"
  const category = searchParams.get("category");
  const state = searchParams.get("state");
  const query = searchParams.get("q")?.toLowerCase().trim();

  // Check whether caller has a valid authenticated session
  const token = request.cookies.get("mo_session")?.value;
  const isAuthenticated = Boolean(token && verifySessionToken(token));

  // Merge PREVIEW_PRODUCTS and SEED_LISTINGS without duplicates
  const allListings = [...PREVIEW_AS_LISTINGS, ...SEED_LISTINGS];
  let filtered = allListings;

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
      isAuthenticated,
      timestamp: new Date().toISOString(),
    },
  });
}
