import { prisma, getActiveDataAdapter } from "@/lib/db";
import { SEED_CATEGORIES, type CategoryNode } from "@/data/categories";
import { PREVIEW_PRODUCTS, PREVIEW_SUPPLIERS, type PreviewProduct } from "@/data/previewCatalog";
import { SEED_LISTINGS, type UnifiedListing } from "@/data/listings";

/**
 * [Phase 1 cutover — read paths only, Agent A1]
 *
 * First slice of the catalog read cutover: when the active data adapter is
 * PostgreSQL the marketplace read APIs (GET /api/categories, GET /api/listings,
 * GET /api/listings/[id]) are served from seeded database rows; when the
 * adapter is "local-fallback" (offline SQLite bundle / preview posture) the
 * historical in-memory behavior is preserved untouched.
 *
 * Contract kept intact: `getActiveDataAdapter()` (src/lib/db.ts) remains the
 * single source of truth — the demo-session fallback
 * (src/lib/auth/demo-session.ts) keys off the same signal, so enabling the
 * PostgreSQL adapter cleanly deactivates demo-only affordances elsewhere.
 *
 * Resilience: any database failure below degrades to the static preview
 * sources (`source: "preview"`) instead of 500-ing the public surface; the
 * response `meta.dataAdapter` field exposes which source served the request.
 *
 * Write paths (RFQs, quotations, messaging) intentionally remain on the
 * in-memory demo stores in this wave (see docs/CHECKLIST.md Phase 1.5).
 */

/** Row shape shared by both sources — UnifiedListing plus the preview extras. */
export interface CatalogListingRecord extends UnifiedListing {
  /**
   * Human display price ("₹110–₹140"). Always present on database rows
   * (synthesized); legacy static preview rows may omit it, exactly as before.
   */
  priceDisplay?: string;
  /** Human text form ("500 kg") — preview products carry it, DB rows synthesize it. */
  minOrderQuantityText?: string;
  /** Preview rows carry star strings ("4.6"); DB rows carry ratingAvg numbers. */
  rating?: number | string;
  reviews?: number;
}

export type CatalogSource = "database" | "preview";

export interface CatalogListingsResult {
  source: CatalogSource;
  listings: CatalogListingRecord[];
}

export interface CatalogCategoriesResult {
  source: CatalogSource;
  categories: CategoryNode[];
}

// ---------------------------------------------------------------------------
// Preview (local-fallback / in-memory) sources — unchanged behavior.
// ---------------------------------------------------------------------------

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

/** Convert unified preview products to the unified listing format (verbatim from the legacy route). */
const PREVIEW_AS_LISTINGS: CatalogListingRecord[] = PREVIEW_PRODUCTS.map((p: PreviewProduct) => {
  const sup = PREVIEW_SUPPLIERS.find((s) => s.id === p.sid);
  const state = resolveState(p.city);
  const city = resolveCity(p.city);

  return {
    id: p.id,
    businessId: p.sid,
    businessName: p.supplier,
    businessVerification: p.verified ? ("VERIFIED" as const) : ("UNVERIFIED" as const),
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

/** Legacy static source, exactly as the routes served it pre-cutover. */
export function staticCatalogListings(): CatalogListingRecord[] {
  return [...PREVIEW_AS_LISTINGS, ...SEED_LISTINGS];
}

export function staticCatalogCategories(): CategoryNode[] {
  return SEED_CATEGORIES;
}

// ---------------------------------------------------------------------------
// PostgreSQL mapping helpers.
// ---------------------------------------------------------------------------

/** Releases a Prisma JSON value that may travel back as a serialized string. */
function normalizeJsonValue(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }
  return value;
}

function toStringArray(value: unknown): string[] {
  const parsed = normalizeJsonValue(value);
  if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === "string");
  if (typeof parsed === "string" && parsed.length > 0) return [parsed];
  return [];
}

function toSpecRecord(value: unknown): Record<string, string> {
  const parsed = normalizeJsonValue(value);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const out: Record<string, string> = {};
    for (const [key, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" || typeof v === "number") out[key] = String(v);
    }
    return out;
  }
  return {};
}

function toPlainNumber(value: number | null): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Compact ₹ formatting consistent with the preview price strings. */
function rupees(n: number): string {
  const normalized = Number.isInteger(n) ? n : Number(n.toFixed(2));
  return `₹${normalized.toLocaleString("en-IN")}`;
}

function priceRangeDisplay(min: number | undefined, max: number | undefined): string {
  if (min !== undefined && max !== undefined) return `${rupees(min)}–${rupees(max)}`;
  if (min !== undefined) return `${rupees(min)}+`;
  return "Price on Request";
}

function moqText(minOrderQuantity: number | null, priceUnit: string | null): string | undefined {
  if (!minOrderQuantity) return undefined;
  const unit = (priceUnit || "units").replace(/^per\s+/i, "");
  return `${minOrderQuantity} ${unit}`;
}

/** Public-safe downgrade of REJECTED is UNVERIFIED for directory display. */
function publicVerification(status: string): "VERIFIED" | "PENDING" | "UNVERIFIED" {
  if (status === "VERIFIED") return "VERIFIED";
  if (status === "PENDING") return "PENDING";
  return "UNVERIFIED";
}

interface FullListingRow {
  id: string;
  slug: string;
  title: string;
  type: string;
  description: string;
  images: unknown;
  priceMin: number | null;
  priceMax: number | null;
  priceUnit: string | null;
  minOrderQuantity: number | null;
  supplyCapacity: string | null;
  specifications: unknown;
  rateMin: number | null;
  rateMax: number | null;
  rateType: string | null;
  serviceAreas: unknown;
  qualifications: unknown;
  isFeatured: boolean;
  viewsCount: number;
  createdAt: Date;
  category: { name: string; slug: string } | null;
  business: {
    id: string;
    businessName: string;
    verificationStatus: string;
    state: string;
    city: string;
    pincode: string;
    ratingAvg: number;
    reviewsCount: number;
    user: {
      fullName: string;
      phoneNumber: string;
      email: string | null;
    } | null;
  } | null;
}

function dbRowToCatalogListing(row: FullListingRow): CatalogListingRecord {
  const business = row.business;
  const category = row.category;
  const isProduct = row.type === "PRODUCT";

  const priceMin = toPlainNumber(row.priceMin);
  const priceMax = toPlainNumber(row.priceMax);
  const rateMin = toPlainNumber(row.rateMin);
  const rateMax = toPlainNumber(row.rateMax);
  const baseForDisplay = isProduct ? priceMin : rateMin;
  const topForDisplay = isProduct ? priceMax : rateMax;

  return {
    id: row.id,
    businessId: business?.id || row.id,
    businessName: business?.businessName || "Merchant of India Supplier",
    businessVerification: publicVerification(business?.verificationStatus || "UNVERIFIED"),
    title: row.title,
    slug: row.slug,
    type: (row.type === "SERVICE" ? "SERVICE" : "PRODUCT") as "PRODUCT" | "SERVICE",
    categorySlug: category?.slug || "general",
    categoryName: category?.name || "General",
    description: row.description,
    images: toStringArray(row.images),
    state: business?.state || "India",
    city: business?.city || "India",
    pincode: business?.pincode || "000000",
    priceDisplay: priceRangeDisplay(baseForDisplay, topForDisplay),
    priceUnit: row.priceUnit || undefined,
    minOrderQuantity: toPlainNumber(row.minOrderQuantity),
    minOrderQuantityText:
      moqText(row.minOrderQuantity, row.priceUnit) ??
      (isProduct ? undefined : "Flexible scope"),
    supplyCapacity: row.supplyCapacity || undefined,
    specifications: toSpecRecord(row.specifications),
    rateMin,
    rateMax,
    rateType: (row.rateType as UnifiedListing["rateType"]) || undefined,
    serviceAreas: toStringArray(row.serviceAreas),
    qualifications: toStringArray(row.qualifications),
    rating: business?.ratingAvg || undefined,
    reviews: business?.reviewsCount || undefined,
    // Server-side contact shield preview set: never leaves this module except
    // through the route's authorization-aware sanitizer (Blueprint rule #6).
    sellerContact: {
      contactPerson: business?.user?.fullName
        ? `${business.user.fullName} (Sales Desk)`
        : `${business?.businessName || "Supplier"} Sales Desk`,
      phone: business?.user?.phoneNumber || "",
      email: business?.user?.email || `${row.slug}@merchantofindia.in`,
    },
    isFeatured: row.isFeatured,
    viewsCount: row.viewsCount,
    createdAt: row.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Public read services.
// ---------------------------------------------------------------------------

const LISTING_ROW_SELECT = {
  id: true,
  slug: true,
  title: true,
  type: true,
  description: true,
  images: true,
  priceMin: true,
  priceMax: true,
  priceUnit: true,
  minOrderQuantity: true,
  supplyCapacity: true,
  specifications: true,
  rateMin: true,
  rateMax: true,
  rateType: true,
  serviceAreas: true,
  qualifications: true,
  isFeatured: true,
  viewsCount: true,
  createdAt: true,
} as const;

/**
 * GET /api/categories source. PostgreSQL mode returns the seeded category tree
 * (2-level hierarchy incl. subcategories); parents without a `type` column map
 * to "BOTH" because the persistence layer is taxonomic, not product/service
 * scoped (single-refresh taxonomy, ARCHITECTURE.md §1).
 */
export async function listCatalogCategories(): Promise<CatalogCategoriesResult> {
  if (getActiveDataAdapter() === "postgres") {
    try {
      const rows = await prisma.category.findMany({ orderBy: { createdAt: "asc" } });
      const byId = new Map<string, CategoryNode>();
      for (const row of rows) {
        byId.set(row.id, {
          id: row.id,
          name: row.name,
          slug: row.slug,
          type: "BOTH",
          description: row.description || "",
          subcategories: [],
        });
      }
      for (const row of rows) {
        if (row.parentId) byId.get(row.parentId)?.subcategories.push({ id: row.id, name: row.name, slug: row.slug });
      }
      const categories = rows.filter((r) => !r.parentId && byId.has(r.id)).map((r) => byId.get(r.id)!);
      return { source: "database", categories };
    } catch (error) {
      console.warn("[catalog-reads] PostgreSQL categories read failed; serving preview taxonomy.", error);
    }
  }
  return { source: "preview", categories: staticCatalogCategories() };
}

/**
 * GET /api/listings source. PostgreSQL mode serves PUBLISHED database rows
 * (joined to business + category + owning contact). Preview mode returns the
 * same merged static catalog the route historically assembled.
 */
export async function listCatalogListings(): Promise<CatalogListingsResult> {
  if (getActiveDataAdapter() === "postgres") {
    try {
      const rows = await prisma.listing.findMany({
        where: { status: "PUBLISHED" },
        orderBy: { isFeatured: "desc" },
        select: {
          ...LISTING_ROW_SELECT,
          category: { select: { name: true, slug: true } },
          business: {
            select: {
              id: true,
              businessName: true,
              verificationStatus: true,
              state: true,
              city: true,
              pincode: true,
              ratingAvg: true,
              reviewsCount: true,
              user: { select: { fullName: true, phoneNumber: true, email: true } },
            },
          },
        },
      });
      const listings = rows.map((row) => dbRowToCatalogListing(row as unknown as FullListingRow));
      return { source: "database", listings };
    } catch (error) {
      console.warn("[catalog-reads] PostgreSQL listings read failed; serving preview catalog.", error);
    }
  }
  return { source: "preview", listings: staticCatalogListings() };
}

/**
 * GET /api/listings/[id] source. PostgreSQL mode looks up by listing id OR
 * slug; misses fall back to the legacy static lookup so any pre-seed deep link
 * keeps resolving.
 */
export async function findCatalogListing(
  idOrSlug: string
): Promise<{ source: CatalogSource; listing: CatalogListingRecord | null }> {
  if (getActiveDataAdapter() === "postgres") {
    try {
      const row = await prisma.listing.findFirst({
        where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], status: "PUBLISHED" },
        select: {
          ...LISTING_ROW_SELECT,
          category: { select: { name: true, slug: true } },
          business: {
            select: {
              id: true,
              businessName: true,
              verificationStatus: true,
              state: true,
              city: true,
              pincode: true,
              ratingAvg: true,
              reviewsCount: true,
              user: { select: { fullName: true, phoneNumber: true, email: true } },
            },
          },
        },
      });
      if (row) {
        return { source: "database", listing: dbRowToCatalogListing(row as unknown as FullListingRow) };
      }
    } catch (error) {
      console.warn("[catalog-reads] PostgreSQL listing lookup failed; serving preview catalog.", error);
    }
  }
  const staticHit =
    staticCatalogListings().find((item) => item.id === idOrSlug || item.slug === idOrSlug) || null;
  return { source: "preview", listing: staticHit };
}
