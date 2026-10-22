import { prisma } from "@/lib/db";
import {
  computeQuotationTotals,
  BuyRequirementItem,
  QuotationItem,
  QuotationStatus,
  RFQStatus,
} from "@/data/rfq/store";
import type { SessionUser } from "@/lib/auth/session";
import type { BusinessProfile, Prisma } from "@prisma/client";

/**
 * [Phase-1.5 write cutover — Agent A5]
 *
 * PostgreSQL-backed persistence layer for the RFQ + quotation engine. When
 * `getActiveDataAdapter() === "postgres"` the routes in
 * `src/app/api/rfq/route.ts` and `src/app/api/quotations/route.ts` serve from
 * and write into the `buy_requirements` / `quotations` tables; the
 * `local-fallback` adapter keeps the historical in-memory demo behavior
 * (src/data/rfq/store.ts) byte-identical, landed at the same layer A1 used for
 * the catalog read cutover (payload builders + store adapters, no duplicated
 * route logic).
 *
 * Contract notes (see docs/DECISIONS.md ADR-006 + ADR-008):
 *  - Award state: the DB `RFQStatus` enum keeps A1's contract set
 *    (OPEN | QUOTED | CLOSED | CANCELLED). The demo-only `ACCEPTED` RFQ tier is
 *    DERIVED on read: QUOTED + an existing quotation.status = ACCEPTED maps to
 *    payload "ACCEPTED", so `/buyer/quotes` and `/rfq/leads` render the exact
 *    same values in both adapters without a schema/migration change.
 *  - Response envelopes, error-code ladders and payload field shapes stay
 *    identical across adapters. meta.total in GET /api/quotations is the
 *    DATABASE count (unfiltered) vs the store count in demo mode.
 *  - Contact shielding (ADR-008): the services return RAW database payloads;
 *    the routes own the browser-safe masking pass (same builder as GET) for
 *    every POST/PATCH/GET response. This file additionally owns seller
 *    attribution truth (resolveValidatedSessionBusinessId) and the registered
 *    gates — quotation POST is session-gated in postgres mode (401
 *    UNAUTHORIZED, mirroring the RFQ route) so no anonymous write is possible.
 *  - Notify hooks (notifyRfqMatch / notifyQuotationReceived /
 *    notifyQuotationDecision) fire in both modes with real DB ids as
 *    recipients and carry the raw payloads (SMS routing reads buyerPhone); the
 *    notification log itself stays in-memory (A6 scope).
 *  - DB failures degrade GETs to the demo feed (never a 500); writes fail
 *    closed with the same SERVER_ERROR envelope instead of forking demo data
 *    (details are logged server-side only, never echoed to clients).
 */

/** Typed service failure; the route maps it 1:1 onto the HTTP error ladder. */
export class RfqServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "RfqServiceError";
  }
}

type PrismaRFQStatus = "OPEN" | "QUOTED" | "CLOSED" | "CANCELLED";
type PrismaQuoteStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";

const BUYER_CONTACT_SELECT = { fullName: true, phoneNumber: true } as const;
const CATEGORY_LABEL_SELECT = { id: true, slug: true, name: true } as const;
const SELLER_CONTACT_INCLUDE = {
  select: {
    id: true,
    businessName: true,
    verificationStatus: true,
    user: { select: BUYER_CONTACT_SELECT },
  },
} as const;

/* -------------------------------------------------------------------------- */
/* Status / payload mapping helpers                                            */
/* -------------------------------------------------------------------------- */

/**
 * DB RFQ status -> route payload status. `ACCEPTED` is the derived award tier:
 * QUOTED with an accepted quotation reads as ACCEPTED so both adapters emit the
 * same lifecycle vocabulary (ADR-006 — no RFQStatus enum migration needed).
 * UNUSED-flagged CANCELLED tiers fold into CLOSED for payload safety.
 */
function mapDbRfqStatus(status: PrismaRFQStatus, awarded: boolean): RFQStatus {
  if (status === "CANCELLED") return "CLOSED";
  if (status === "QUOTED" && awarded) return "ACCEPTED";
  return status;
}

/**
 * DB quote status -> payload status. Writers never create EXPIRED rows, but a
 * defensively mapped enum keeps QuotationItem exhaustive (the comparison
 * matrix's badge map only knows PENDING | ACCEPTED | REJECTED).
 * `quote.status = EXPIRED -> PENDING` still means "not awardable": the award
 * guard re-checks validUntil server-side.
 */
function mapDbQuotationStatus(status: PrismaQuoteStatus): QuotationStatus {
  return status === "EXPIRED" ? "PENDING" : status;
}

/** End-of-day epoch (ms) for a quotation validity timestamp, mirroring the demo store's date-string guard. */
function validityEndMs(validUntil: Date): number {
  return validUntil.getTime() + 86_399_999;
}

/** Resolves the set of requirement ids that carry an accepted (awarded) quotation. */
async function awardedRequirementIds(
  tx: Pick<Prisma.TransactionClient, "quotation"> | typeof prisma = prisma
): Promise<Set<string>> {
  const accepted = await tx.quotation.findMany({
    where: { status: "ACCEPTED" },
    select: { requirementId: true },
  });
  return new Set(accepted.map((q) => q.requirementId));
}

/* -------------------------------------------------------------------------- */
/* Row -> payload mappers (store-shape parity for both adapter modes)          */
/* -------------------------------------------------------------------------- */

interface RfqRow {
  id: string;
  buyerId: string;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  targetBudget: number | null;
  deliveryPincode: string;
  deliveryCity: string;
  deliveryState: string;
  status: PrismaRFQStatus;
  quotesCount: number;
  createdAt: Date;
  buyer: { fullName: string; phoneNumber: string } | null;
  category: { slug: string; name: string } | null;
}

export function rfqRowToPayload(row: RfqRow, awarded: boolean): BuyRequirementItem {
  return {
    id: row.id,
    buyerId: row.buyerId,
    buyerName: row.buyer?.fullName || "Verified Buyer",
    buyerPhone: row.buyer?.phoneNumber || "+91-Verified",
    title: row.title,
    categorySlug: row.category?.slug || "general",
    categoryName: row.category?.name || "General Goods",
    description: row.description,
    quantity: row.quantity,
    unit: row.unit,
    targetBudget: typeof row.targetBudget === "number" ? row.targetBudget : undefined,
    deliveryPincode: row.deliveryPincode,
    deliveryCity: row.deliveryCity,
    deliveryState: row.deliveryState,
    status: mapDbRfqStatus(row.status, awarded),
    quotesCount: row.quotesCount,
    createdAt: row.createdAt.toISOString(),
  };
}

interface QuoteRow {
  id: string;
  requirementId: string;
  sellerBusinessId: string;
  quoteAmount: number;
  gstAmount: number;
  totalAmount: number;
  validUntil: Date;
  terms: string;
  status: PrismaQuoteStatus;
  createdAt: Date;
  sellerBusiness: {
    id: string;
    businessName: string;
    verificationStatus: string;
    user: { fullName: string; phoneNumber: string } | null;
  } | null;
}

export function quotationRowToPayload(row: QuoteRow): QuotationItem {
  const quoteAmount = row.quoteAmount;
  const gstAmount = row.gstAmount;
  // The PG table does not persist gstRate (gstAmount is authoritative) —
  // reconstruct it preserving seeded/demo values (0, 5, 12, 18, 28 exact).
  const gstRate =
    quoteAmount > 0 ? Math.round((gstAmount / quoteAmount) * 100 * 100) / 100 : 0;
  return {
    id: row.id,
    requirementId: row.requirementId,
    sellerBusinessId: row.sellerBusinessId,
    sellerBusinessName: row.sellerBusiness?.businessName || "Merchant Supplier",
    sellerPhone: row.sellerBusiness?.user?.phoneNumber || "+91-Seller",
    quoteAmount,
    gstRate,
    gstAmount,
    totalAmount: row.totalAmount,
    // Demo payloads carry the date-only validity form ("2026-11-15").
    validUntil: row.validUntil.toISOString().split("T")[0],
    terms: row.terms,
    status: mapDbQuotationStatus(row.status),
    sellerVerified: row.sellerBusiness?.verificationStatus === "VERIFIED",
    createdAt: row.createdAt.toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* GET /api/rfq — PostgreSQL RFQ feed                                          */
/* -------------------------------------------------------------------------- */

const RFQ_FEED_INCLUDE = {
  buyer: { select: BUYER_CONTACT_SELECT },
  category: { select: CATEGORY_LABEL_SELECT },
} as const;

/**
 * Newest-first RFQ feed in the exact BuyRequirementItem shape. The demo store
 * unshifts new rows, so the historical ordering contract is newest-first.
 */
export async function listPostgresRfqs(): Promise<BuyRequirementItem[]> {
  const [rows, awarded] = await Promise.all([
    prisma.buyRequirement.findMany({
      orderBy: { createdAt: "desc" },
      include: RFQ_FEED_INCLUDE,
    }),
    awardedRequirementIds(),
  ]);
  return rows.map((row) => rfqRowToPayload(row as unknown as RfqRow, awarded.has(row.id)));
}

/* -------------------------------------------------------------------------- */
/* POST /api/rfq — insert BuyRequirement (registered buyers only, ADR-006)     */
/* -------------------------------------------------------------------------- */

export interface CreateRfqInput {
  sessionUser: SessionUser | null;
  title: string;
  categorySlug?: string;
  categoryName?: string;
  description: string;
  quantity: number;
  unit: string;
  targetBudget?: number;
  deliveryPincode: string;
  deliveryCity?: string;
  deliveryState?: string;
}

/**
 * Resolves the RFQ category FK from the posted slug, mirroring the seeder's
 * fallback chain (exact slug → slugified category name → stable machinery root
 * → first category) and the demo store's tolerant defaults.
 */
export function slugifyTaxonomyTerm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function resolveRfqCategory(categorySlug?: string, categoryName?: string) {
  const slug = (categorySlug || "").trim();
  if (slug) {
    const exact = await prisma.category.findFirst({ where: { slug }, select: CATEGORY_LABEL_SELECT });
    if (exact) return exact;
  }
  const named = (categoryName || "").trim();
  if (named) {
    const byName = await prisma.category.findFirst({
      where: { slug: slugifyTaxonomyTerm(named) },
      select: CATEGORY_LABEL_SELECT,
    });
    if (byName) return byName;
  }
  // Demo POSTs default to slug "general"/"General Goods"; the DB taxonomy has
  // no "general" node, so fall back to the seeder's stable machinery root,
  // then to the first-created category — DB rows stay category-FK truthful.
  const fallback =
    (await prisma.category.findFirst({ where: { id: "cat-machinery" }, select: CATEGORY_LABEL_SELECT })) ||
    (await prisma.category.findFirst({ orderBy: { createdAt: "asc" }, select: CATEGORY_LABEL_SELECT }));
  return fallback;
}

export async function createPostgresRfq(input: CreateRfqInput): Promise<BuyRequirementItem> {
  // [F-002] postgres posture = real accounts only; the cookie-less demo buyer
  // affordance stays local-fallback-only (resolveDemoSession already handles).
  if (!input.sessionUser) {
    throw new RfqServiceError(401, "UNAUTHORIZED", "Sign in to post a requirement");
  }

  const category = await resolveRfqCategory(input.categorySlug, input.categoryName);
  const quantity = Math.max(1, Math.round(Number(input.quantity) || 0));
  const targetBudget =
    input.targetBudget !== undefined && Number.isFinite(Number(input.targetBudget))
      ? Number(input.targetBudget)
      : null;

  const created = await prisma.buyRequirement.create({
    data: {
      buyerId: input.sessionUser.id,
      categoryId: category?.id ?? "",
      quantity,
      unit: input.unit,
      title: input.title,
      description: input.description,
      targetBudget: targetBudget === 0 ? null : targetBudget,
      deliveryPincode: input.deliveryPincode,
      deliveryCity: input.deliveryCity?.trim() || "Pan-India",
      deliveryState: input.deliveryState?.trim() || "All India",
      status: "OPEN",
      quotesCount: 0,
    },
    include: RFQ_FEED_INCLUDE,
  });

  return rfqRowToPayload(created as unknown as RfqRow, false);
}

/* -------------------------------------------------------------------------- */
/* GET /api/quotations — feed rows, rfq index + meta counts                     */
/* -------------------------------------------------------------------------- */

export interface ListQuotationsFilters {
  requirementId?: string | null | undefined;
  status?: string | null | undefined;
}

export interface PostgresQuotationFeed {
  quotes: QuotationItem[];
  rfqIndex: Map<string, BuyRequirementItem>;
  meta: { total: number; pending: number; accepted: number; rejected: number };
}

/**
 * Quotation feed for the route's contact-shielding pass. `requirementId` /
 * `status` filters mirror the demo GET (unknown status strings are tolerated
 * as no-ops for byte-identical parity). meta.counts are FULL-TABLE counts —
 * the demo meta reports unfiltered store totals, so the DB adapter does too.
 */
export async function listPostgresQuotations(
  filters: ListQuotationsFilters
): Promise<PostgresQuotationFeed> {
  const where: Prisma.QuotationWhereInput = {};
  if (filters.requirementId) where.requirementId = filters.requirementId;
  const status = (filters.status || "") as PrismaQuoteStatus;
  if (["PENDING", "ACCEPTED", "REJECTED", "EXPIRED"].includes(status)) where.status = status;

  const [rows, rfqRows, awarded, total, pending, accepted, rejected] = await Promise.all([
    prisma.quotation.findMany({ where, orderBy: { createdAt: "desc" }, include: { sellerBusiness: SELLER_CONTACT_INCLUDE } }),
    prisma.buyRequirement.findMany({ orderBy: { createdAt: "desc" }, include: RFQ_FEED_INCLUDE }),
    awardedRequirementIds(),
    prisma.quotation.count(),
    prisma.quotation.count({ where: { status: "PENDING" } }),
    prisma.quotation.count({ where: { status: "ACCEPTED" } }),
    prisma.quotation.count({ where: { status: "REJECTED" } }),
  ]);

  const rfqIndex = new Map<string, BuyRequirementItem>(
    rfqRows.map((row) => [row.id, rfqRowToPayload(row as unknown as RfqRow, awarded.has(row.id))])
  );
  return {
    quotes: rows.map((row) => quotationRowToPayload(row as unknown as QuoteRow)),
    rfqIndex,
    meta: { total, pending, accepted, rejected },
  };
}

/* -------------------------------------------------------------------------- */
/* POST /api/quotations — server-computed GST, DB-level duplicate guard        */
/* -------------------------------------------------------------------------- */

export interface CreateQuotationInput {
  requirementId: string;
  sellerBusinessId?: string;
  sellerBusinessName: string;
  sellerPhone?: string;
  quoteAmount: number;
  gstRate: number;
  validUntil?: string;
  terms: string;
  sessionUser: SessionUser | null;
}

/**
 * [D1 — contact-shield hardening] Validates a session's seller-identity claim
 * against the live table. Sessions represent a seller identity ONLY through
 * `SessionUser.businessId`, so a caller may act for that business only when
 * the profile EXISTS and is OWNED by the session user
 * (`BusinessProfile.userId === SessionUser.id`). Anything else (missing
 * profile, stale cookie, foreign claim) resolves to null and the caller is
 * treated as plain buyer posture — attribution then falls back to the
 * caller-supplied id/name and every seller contact stays masked.
 *
 * Consumed by the route layer for the response exposure decision (effective
 * session user) and by resolveSellerBusiness for truthful attribution.
 */
export async function resolveValidatedSessionBusinessId(
  sessionUser: SessionUser | null
): Promise<string | null> {
  const claimedBusinessId = sessionUser?.businessId;
  if (!sessionUser || !claimedBusinessId) return null;
  const profile = await prisma.businessProfile.findUnique({
    where: { id: claimedBusinessId },
    select: { id: true, userId: true },
  });
  return profile && profile.userId === sessionUser.id ? profile.id : null;
}

/**
 * Seller identity resolution (the demo store's PREVIEW_SUPPLIERS matcher
 * semantics — exact name → bidirectional name containment, oldest profile
 * first for determinism) re-ordered for attribution truth under [D1]:
 *   1. the session's OWN business, validated by ownership (session-wins — a
 *      signed-in seller is always attributed truthfully to their own profile);
 *   2. an explicitly supplied `sellerBusinessId` that exists (the buyer-named
 *      bid flows of the preview matrix — attributed, but the caller is NOT the
 *      business, so contact stays masked in the response);
 *   3. exact name → containment name match.
 * Returns null when nothing resolves; the route refuses with 400 instead of
 * fabricating a foreign key.
 */
async function resolveSellerBusiness(
  input: CreateQuotationInput
): Promise<Pick<BusinessProfile, "id" | "businessName" | "verificationStatus" | "userId"> | null> {
  const sessionBusinessId = await resolveValidatedSessionBusinessId(input.sessionUser);
  if (sessionBusinessId) {
    const bySession = await prisma.businessProfile.findUnique({
      where: { id: sessionBusinessId },
      select: { id: true, businessName: true, verificationStatus: true, userId: true },
    });
    if (bySession) return bySession;
  }
  if (input.sellerBusinessId) {
    const byId = await prisma.businessProfile.findUnique({
      where: { id: input.sellerBusinessId },
      select: { id: true, businessName: true, verificationStatus: true, userId: true },
    });
    if (byId) return byId;
  }
  const normalized = String(input.sellerBusinessName).toLowerCase().trim();
  if (normalized) {
    const profiles = await prisma.businessProfile.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, businessName: true, verificationStatus: true, userId: true },
    });
    const exact = profiles.find((p) => p.businessName.toLowerCase().trim() === normalized);
    if (exact) return exact;
    const fuzzy = profiles.find(
      (p) =>
        normalized.includes(p.businessName.toLowerCase().trim()) ||
        p.businessName.toLowerCase().trim().includes(normalized)
    );
    if (fuzzy) return fuzzy;
  }
  return null;
}

export interface CreatedQuotation {
  quotation: QuotationItem;
  rfq: BuyRequirementItem;
}

export async function createPostgresQuotation(input: CreateQuotationInput): Promise<CreatedQuotation> {
  const rfq = await prisma.buyRequirement.findUnique({
    where: { id: input.requirementId },
    include: RFQ_FEED_INCLUDE,
  });
  if (!rfq) {
    throw new RfqServiceError(404, "NOT_FOUND", "Requirement not found");
  }

  const awarded = (await awardedRequirementIds()).has(rfq.id);
  const isActiveForBids = rfq.status === "OPEN" || (rfq.status === "QUOTED" && !awarded);
  if (!isActiveForBids) {
    // Demo contract: awarded (payload ACCEPTED) and CLOSED requirements refuse
    // new bids with RFQ_NOT_ACTIVE; the payload-mapped status fills the message
    // so both adapters speak the same vocabulary.
    throw new RfqServiceError(
      409,
      "RFQ_NOT_ACTIVE",
      `Requirement is ${mapDbRfqStatus(rfq.status, awarded)}; new quotations can no longer be submitted`
    );
  }

  // [D3 — registered-buyer gate] A PostgreSQL (registered-account) posture
  // never lets a cookie-less request persist anything: quotation submission
  // requires a signed-in session, exactly like the RFQ route's gate
  // (ADR-006 §4 / ADR-008). The gate sits after the rfq-lookup (404) and
  // lifecycle (409) checks so anonymous probing of unknown / awarded rows
  // keeps the historical ladder — but ALWAYS before seller attribution and
  // the write: no anonymous request can create rows, increment quotesCount,
  // advance the lifecycle or fire notifications.
  if (!input.sessionUser) {
    throw new RfqServiceError(401, "UNAUTHORIZED", "Sign in to submit a quotation");
  }

  const seller = await resolveSellerBusiness(input);
  if (!seller) {
    throw new RfqServiceError(
      400,
      "VALIDATION_ERROR",
      "Seller business could not be resolved — pass sellerBusinessId, a matching business name, or sign in as a seller"
    );
  }

  // Server-side GST math (shared with the demo adapter + comparison matrix).
  const totals = computeQuotationTotals(Number(input.quoteAmount), Number(input.gstRate));

  try {
    const created = await prisma.$transaction(async (tx) => {
      const quote = await tx.quotation.create({
        data: {
          requirementId: rfq.id,
          sellerBusinessId: seller.id,
          quoteAmount: totals.quoteAmount,
          gstAmount: totals.gstAmount,
          totalAmount: totals.totalAmount,
          validUntil: input.validUntil
            ? new Date(input.validUntil)
            : new Date(Date.now() + 14 * 86400000),
          terms: input.terms,
          status: "PENDING",
        },
        include: { sellerBusiness: SELLER_CONTACT_INCLUDE },
      });

      // quotesCount + OPEN -> QUOTED advance ride the same transaction, so
      // buy_requirements.quotes_count stays relational-truthful (seeder rule).
      const updatedRfq = await tx.buyRequirement.update({
        where: { id: rfq.id },
        data: {
          quotesCount: { increment: 1 },
          ...(rfq.status === "OPEN" ? { status: "QUOTED" as const } : {}),
        },
        include: RFQ_FEED_INCLUDE,
      });

      return { quote, updatedRfq };
    });

    return {
      quotation: quotationRowToPayload(created.quote as unknown as QuoteRow),
      rfq: rfqRowToPayload(created.updatedRfq as unknown as RfqRow, awarded),
    };
  } catch (error) {
    // DB-level duplicate guard (partial unique index): a concurrent duplicate
    // business bid loses the insert race with P2002 — same 409 contract code.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      throw new RfqServiceError(
        409,
        "DUPLICATE_QUOTATION",
        "A pending quotation from this business already exists for this requirement"
      );
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* PATCH /api/quotations — decision transitions (SERIALIZABLE, ADR-006)        */
/* -------------------------------------------------------------------------- */

export interface DecideQuotationInput {
  quotationId: string;
  nextStatus: "ACCEPTED" | "REJECTED";
  sessionUser: SessionUser;
}

/**
 * Punctuation of the demo PATCH ladder (400/401 live in the route; 404 → 403 →
 * 409 here) executed under a SERIALIZABLE transaction so a concurrent
 * double-award aborts with a 409 QUOTE_ALREADY_ACCEPTED instead of silently
 * overwriting the stored award.
 */
export async function applyPostgresQuotationDecision(input: DecideQuotationInput): Promise<CreatedQuotation> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const quote = await tx.quotation.findUnique({
          where: { id: input.quotationId },
          include: { sellerBusiness: SELLER_CONTACT_INCLUDE },
        });
        if (!quote) {
          throw new RfqServiceError(404, "NOT_FOUND", "Quotation not found");
        }

        const rfq = await tx.buyRequirement.findUnique({
          where: { id: quote.requirementId },
          include: RFQ_FEED_INCLUDE,
        });
        if (!rfq) {
          throw new RfqServiceError(404, "NOT_FOUND", "Parent requirement not found");
        }

        const isPlatformPrivileged =
          input.sessionUser.role === "ADMIN" || input.sessionUser.role === "STAFF";
        if (!isPlatformPrivileged && input.sessionUser.id !== rfq.buyerId) {
          throw new RfqServiceError(
            403,
            "FORBIDDEN",
            "Only the requirement owner can act on this quotation"
          );
        }

        if (quote.status !== "PENDING") {
          throw new RfqServiceError(
            409,
            "INVALID_TRANSITION",
            `Quotation cannot move from ${quote.status} to ${input.nextStatus}`
          );
        }

        if (input.nextStatus === "ACCEPTED") {
          const alreadyWinner = await tx.quotation.findFirst({
            where: { requirementId: quote.requirementId, status: "ACCEPTED", id: { not: quote.id } },
            select: { id: true },
          });
          if (alreadyWinner) {
            throw new RfqServiceError(
              409,
              "QUOTE_ALREADY_ACCEPTED",
              "Another quotation for this requirement has already been accepted"
            );
          }
          if (validityEndMs(quote.validUntil) < Date.now()) {
            throw new RfqServiceError(409, "QUOTE_EXPIRED", "Quotation validity period has elapsed");
          }
        }

        const updatedQuote = await tx.quotation.update({
          where: { id: quote.id },
          data: { status: input.nextStatus },
          include: { sellerBusiness: SELLER_CONTACT_INCLUDE },
        });

        // Award state lives on quotations.status (ADR-006): the requirement row
        // collapses ACCEPTED into QUOTED. A reject on an OPEN requirement only
        // advances it to QUOTED (demo store rule, applied verbatim). Existing
        // CANCELLED rows are left untouched instead of being payload-mapped.
        const rfqStatus: PrismaRFQStatus =
          input.nextStatus === "ACCEPTED" || rfq.status === "OPEN" ? "QUOTED" : rfq.status;
        const updatedRfq = await tx.buyRequirement.update({
          where: { id: rfq.id },
          data: { status: rfqStatus },
          include: RFQ_FEED_INCLUDE,
        });

        const awardedAfter = await awardedRequirementIds(tx);
        return {
          quotation: quotationRowToPayload(updatedQuote as unknown as QuoteRow),
          rfq: rfqRowToPayload(updatedRfq as unknown as RfqRow, awardedAfter.has(rfq.id)),
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (error instanceof RfqServiceError) throw error;
    // SERIALIZABLE abort (P2034): the conflicting concurrent transaction won —
    // a blocked accept can ONLY be the double-award race; a blocked reject is
    // a losing-state conflict. Either way: 409, never a silent overwrite.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2034"
    ) {
      throw new RfqServiceError(
        409,
        input.nextStatus === "ACCEPTED" ? "QUOTE_ALREADY_ACCEPTED" : "INVALID_TRANSITION",
        input.nextStatus === "ACCEPTED"
          ? "Another quotation for this requirement has already been accepted"
          : "Quotation was modified concurrently — retry"
      );
    }
    throw error;
  }
}
