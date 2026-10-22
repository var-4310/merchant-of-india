import assert from "node:assert";
import { NextRequest } from "next/server";
import { generateAndSendOtp, verifyOtpCode } from "../../src/lib/auth/otp";
import { createSessionToken, verifySessionToken } from "../../src/lib/auth/session";
import {
  DEMO_PREVIEW_BUYER_ID,
  maskSellerContact,
  resolveDemoSession,
} from "../../src/lib/auth/demo-session";
import type { MessageStreamEvent } from "../../src/modules/messaging/events";
import { runWordPressMigration } from "../../src/modules/migration/importer";
import {
  IN_MEMORY_QUOTATIONS,
  IN_MEMORY_RFQS,
  BuyRequirementItem,
  QuotationItem,
  computeQuotationTotals,
  transitionQuotationStatus,
} from "../../src/data/rfq/store";

/** Deep snapshot of the mutable in-memory stores, so API tests never leak state. */
function snapshotStores() {
  return {
    rfqs: structuredClone(IN_MEMORY_RFQS) as BuyRequirementItem[],
    quotes: structuredClone(IN_MEMORY_QUOTATIONS) as QuotationItem[],
  };
}

function restoreStores(snapshot: { rfqs: BuyRequirementItem[]; quotes: QuotationItem[] }) {
  IN_MEMORY_RFQS.length = 0;
  IN_MEMORY_RFQS.push(...snapshot.rfqs);
  IN_MEMORY_QUOTATIONS.length = 0;
  IN_MEMORY_QUOTATIONS.push(...snapshot.quotes);
}

function patchRequest(body: unknown, cookie?: string) {
  return new NextRequest("http://localhost:3000/api/quotations", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function ownerCookie(): string {
  const token = createSessionToken({
    id: "usr_buyer_delhi",
    phoneNumber: "+919811122233",
    fullName: "Rajiv Sharma",
    role: "BUYER",
  });
  return `mo_session=${token}`;
}

function attackerCookie(): string {
  const token = createSessionToken({
    id: "usr_attacker_mumbai",
    phoneNumber: "+919900001111",
    fullName: "Attacker",
    role: "BUYER",
  });
  return `mo_session=${token}`;
}

/** ADMIN platform session — may always see all quotation contacts. */
function adminCookie(): string {
  const token = createSessionToken({
    id: "usr_admin_master",
    phoneNumber: "+919800000001",
    fullName: "Platform Administrator",
    role: "ADMIN",
  });
  return `mo_session=${token}`;
}

/** SELLER session bound to Bharat Fasteners — the business behind seed quote quo-201. */
function sellerSelfCookie(): string {
  const token = createSessionToken({
    id: "usr_seller_bharat",
    phoneNumber: "+919814012345",
    fullName: "Bharat Fasteners Seller",
    role: "SELLER",
    businessId: "biz-bharat-fasteners",
  });
  return `mo_session=${token}`;
}

/**
 * [ADR-008] PG-truthful seller session: the session user id is the seeded DB
 * OWNER of biz-bharat-fasteners (business_profiles.userId === "usr_biz-bharat-
 * fasteners"), so the ownership-validated seller-identity claim holds in
 * postgres mode (used by the 8f.7 session-wins attribution probe).
 */
function bharatOwnerCookie(): string {
  const token = createSessionToken({
    id: "usr_biz-bharat-fasteners",
    phoneNumber: "+919814012345",
    fullName: "Harpreet Singh",
    role: "SELLER",
    businessId: "biz-bharat-fasteners",
  });
  return `mo_session=${token}`;
}

/** Browser-safe RFQ-feed row after the ADR-008 buyer shield (8f.7 probes). */
interface ShieldedRfqProbeRow {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  contactShielded: boolean;
}

function routeGetRequest(cookie?: string): NextRequest {
  return new NextRequest("http://localhost:3000/api/quotations", {
    ...(cookie ? { headers: { cookie } } : {}),
  });
}

/** Browser-safe shape of a GET quotation row produced by the route (mask + shield flag). */
interface QuotationPayloadRow {
  id: string;
  sellerPhone: string;
  sellerBusinessName: string;
  quoteAmount: number;
  gstAmount: number;
  totalAmount: number;
  contactShielded: boolean;
}

/** Compile-safe mutable view of process.env (NODE_ENV is readonly in Next typings). */
const RUNTIME_ENV = process.env as Record<string, string | undefined>;

/** Restores NODE_ENV without stringifying `undefined` into the env map. */
function restoreNodeEnv(previous: string | undefined) {
  if (previous === undefined) {
    delete RUNTIME_ENV.NODE_ENV;
  } else {
    RUNTIME_ENV.NODE_ENV = previous;
  }
}

async function runTestSuite() {
  console.log("=== AGENT A10: EXECUTING COMPREHENSIVE SUITE ===");

  // 1. Test Phone OTP Generation & Verification
  console.log("[TEST 1/9] Testing Phone OTP Generation & 10-digit sanitization...");
  const otpRes = await generateAndSendOtp("+91 98765 43210");
  assert.strictEqual(otpRes.success, true, "OTP send should succeed");
  assert.ok(otpRes.testOtp, "Test OTP should exist in development");

  console.log("[TEST 2/9] Testing Phone OTP Validation & Code Acceptance...");
  const valid = await verifyOtpCode("9876543210", otpRes.testOtp!);
  assert.strictEqual(valid, true, "Valid OTP code must be accepted");

  const invalid = await verifyOtpCode("9876543210", "000000");
  assert.strictEqual(invalid, false, "Invalid OTP code must be rejected");

  // 2. Test Cryptographic HMAC Session Tokens
  console.log("[TEST 3/9] Testing HMAC Session Signing & Verification...");
  const user = {
    id: "usr_test_seller",
    phoneNumber: "+919876543210",
    fullName: "A10 Test Seller",
    role: "SELLER" as const,
  };
  const token = createSessionToken(user);
  const session = verifySessionToken(token);
  assert.ok(session, "Session token must be valid");
  assert.strictEqual(session?.id, "usr_test_seller");
  assert.strictEqual(session?.role, "SELLER");

  // 3. Test Security Against Token Tampering
  console.log("[TEST 4/9] Testing Tamper-Detection on Session Cookies...");
  const tamperedToken = token.slice(0, -4) + "XXXX";
  const tamperedSession = verifySessionToken(tamperedToken);
  assert.strictEqual(tamperedSession, null, "Tampered token must be rejected");

  // 4. Test WordPress Migration & SEO 301 Redirect Engine
  console.log("[TEST 5/9] Testing A9 WordPress Migration & SEO Redirect Mapping...");
  const sampleWpPosts = [
    {
      id: 101,
      title: { rendered: "Industrial Fasteners Manufacturer in Punjab" },
      slug: "industrial-fasteners-manufacturer-punjab",
      content: { rendered: "<p>We manufacture SS fasteners.</p>" },
      excerpt: { rendered: "<p>We manufacture SS fasteners.</p>" },
      date: "2026-01-01T00:00:00",
      categories: [1],
      tags: [],
    },
  ];
  const migRes = await runWordPressMigration(sampleWpPosts);
  assert.strictEqual(migRes.importedListings, 1, "Should import 1 listing");
  assert.strictEqual(migRes.preservedRedirectsCount, 1, "Should preserve 1 SEO redirect");

  // 5. Test RFQ & Quotation Store Seed Data & GST Formula
  console.log("[TEST 6/9] Testing A5 RFQ Store Seed Data & GST Formula...");
  assert.ok(IN_MEMORY_RFQS.length >= 1, "Seed RFQs must exist");
  const testRfq = IN_MEMORY_RFQS[0];
  assert.ok(testRfq.id, "RFQ must have an ID");

  const quoteBase = 100000;
  const gstRate = 18;
  const gstAmount = (quoteBase * gstRate) / 100;
  const totalAmount = quoteBase + gstAmount;
  assert.strictEqual(gstAmount, 18000, "18% GST on 100,000 must be 18,000");
  assert.strictEqual(totalAmount, 118000, "Total amount with GST must be 118,000");

  // 6. Phase 4 deep coverage: quotation totals helper, lifecycle guard & API contracts
  console.log("[TEST 7/9] Testing Phase 4 Quotation Engine (GST helper, lifecycle, REST contracts)...");

  // 6a. computeQuotationTotals() — canonical server-side GST math
  const totalsBase = computeQuotationTotals(100000, 18);
  assert.deepStrictEqual(totalsBase, { quoteAmount: 100000, gstRate: 18, gstAmount: 18000, totalAmount: 118000 });
  assert.strictEqual(totalsBase.gstAmount, 18000, "Helper GST on 100,000 @ 18% must be 18,000");
  assert.strictEqual(totalsBase.totalAmount, 118000, "Helper total with GST must be 118,000");

  // Paise rounding consistency with seeded quotation quo-301 (37288 @ 18%)
  const totalsSeed = computeQuotationTotals(37288, 18);
  assert.strictEqual(totalsSeed.gstAmount, 6711.84, "GST must round to 2 decimals (paise precision)");
  assert.strictEqual(totalsSeed.totalAmount, 43999.84, "Invoice total must round to 2 decimals");
  assert.strictEqual(
    totalsSeed.totalAmount,
    IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-301")!.totalAmount,
    "Helper output must match seeded quotation totals (seed consistency)"
  );

  // Fractional base gets normalised so invoice math never carries sub-paise drift
  const totalsFractional = computeQuotationTotals(123.456, 18);
  assert.strictEqual(totalsFractional.quoteAmount, 123.46, "Base amount must normalise to 2 decimals");
  assert.strictEqual(totalsFractional.gstAmount, 22.22, "18% GST on 123.46 must be 22.22");
  assert.strictEqual(totalsFractional.totalAmount, 145.68, "Total must be base + GST after normalisation");

  // Missing/invalid GST rate degrades gracefully to 0% instead of NaN invoice totals
  const totalsNoRate = computeQuotationTotals(500, Number(undefined) || Number.NaN);
  assert.strictEqual(totalsNoRate.gstRate, 0, "Invalid GST rate must degrade to 0");
  assert.strictEqual(totalsNoRate.gstAmount, 0, "0% GST must contribute nothing");
  assert.strictEqual(totalsNoRate.totalAmount, 500, "Total with 0% GST must equal the base amount (no NaN leak)");

  // 6b. transitionQuotationStatus() — store-level lifecycle guard
  let snap = snapshotStores();
  try {
    assert.deepStrictEqual(transitionQuotationStatus("quo-does-not-exist", "ACCEPTED"), {
      ok: false,
      code: "NOT_FOUND",
      message: "Quotation not found",
    });

    // Reject flow: PENDING -> REJECTED persists, and an OPEN requirement advances to QUOTED
    const rejected = transitionQuotationStatus("quo-203", "REJECTED");
    assert.ok(rejected.ok, "PENDING -> REJECTED must succeed");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-203")!.status, "REJECTED");
    assert.strictEqual(IN_MEMORY_RFQS.find((r) => r.id === "rfq-101")!.status, "QUOTED");
    assert.strictEqual(
      IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-203")!.gstAmount,
      53550,
      "Rejection must freeze GST/invoice amounts — only status mutates"
    );

    // Rejected quotation is a terminal state — re-award or re-reject must fail
    assert.strictEqual(transitionQuotationStatus("quo-203", "ACCEPTED").ok, false);
    const reReject = transitionQuotationStatus("quo-203", "REJECTED");
    assert.ok(!reReject.ok && reReject.code === "INVALID_TRANSITION", "REJECTED -> REJECTED must be blocked as an invalid transition");

    // Award flow: PENDING -> ACCEPTED persists and moves the requirement to ACCEPTED
    const awarded = transitionQuotationStatus("quo-201", "ACCEPTED");
    assert.ok(awarded.ok, "PENDING -> ACCEPTED must succeed");
    assert.strictEqual(IN_MEMORY_RFQS.find((r) => r.id === "rfq-101")!.status, "ACCEPTED");

    // Double-award guard: a second quote on the same requirement cannot be accepted
    const doubleAward = transitionQuotationStatus("quo-202", "ACCEPTED");
    assert.ok(!doubleAward.ok && doubleAward.code === "QUOTE_ALREADY_ACCEPTED", "Double-award must be rejected");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-202")!.status, "PENDING", "Double-award attempt must not mutate the losing quote");

    // Accepted quotation is terminal — it cannot be flipped back to REJECTED
    const unaward = transitionQuotationStatus("quo-201", "REJECTED");
    assert.ok(!unaward.ok && unaward.code === "INVALID_TRANSITION", "ACCEPTED -> REJECTED must be blocked");

    // Rejecting a losing bid after award is allowed and must NOT demote the requirement
    const postAwardReject = transitionQuotationStatus("quo-202", "REJECTED");
    assert.ok(postAwardReject.ok, "Post-award rejection of a losing bid must be allowed");
    assert.strictEqual(IN_MEMORY_RFQS.find((r) => r.id === "rfq-101")!.status, "ACCEPTED", "Awarded requirement must stay ACCEPTED after losing bids are rejected");

    // Expired quotations cannot be awarded
    IN_MEMORY_RFQS.push({
      id: "rfq-exp-test",
      buyerId: "usr_buyer_delhi",
      buyerName: "Expiry Probe",
      buyerPhone: "+919900000000",
      title: "Expired validity probe",
      categorySlug: "industrial-machinery-tools",
      categoryName: "Industrial Machinery & Tools",
      description: "Lifecycle guard test fixture.",
      quantity: 1,
      unit: "units",
      deliveryPincode: "110020",
      deliveryCity: "New Delhi",
      deliveryState: "Delhi",
      status: "OPEN",
      quotesCount: 1,
      createdAt: "2026-01-01T00:00:00Z",
    });
    IN_MEMORY_QUOTATIONS.push({
      id: "quo-exp-1",
      requirementId: "rfq-exp-test",
      sellerBusinessId: "biz-exp",
      sellerBusinessName: "Expiry Probe Industries",
      sellerPhone: "+919900000001",
      quoteAmount: 10000,
      gstRate: 18,
      gstAmount: 1800,
      totalAmount: 11800,
      validUntil: "2026-01-01",
      terms: "Expired validity fixture.",
      status: "PENDING",
      createdAt: "2026-01-01T00:00:00Z",
    });
    const expiredAward = transitionQuotationStatus("quo-exp-1", "ACCEPTED");
    assert.ok(!expiredAward.ok && expiredAward.code === "QUOTE_EXPIRED", "Awarding an expired quotation must be rejected");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-exp-1")!.status, "PENDING", "Expired quote must stay PENDING");
  } finally {
    restoreStores(snap);
  }

  // 6c. PATCH /api/quotations — HTTP contract: validation, authorization, idempotency/conflict
  const { GET, POST, PATCH } = await import("../../src/app/api/quotations/route");
  // Pin the whole quotation-engine battery to the demo adapter: F-fix-9 routes
  // PATCH demo gating through getActiveDataAdapter(), so ambient env (tsx loads
  // .env with a live DATABASE_URL on this machine) must not flip semantics.
  const ambientDataAdapter = RUNTIME_ENV.DATA_ADAPTER;
  RUNTIME_ENV.DATA_ADAPTER = "local-fallback";
  snap = snapshotStores();
  try {
    // Validation errors -> 400
    const missingFields = await PATCH(patchRequest({ status: "ACCEPTED" }));
    assert.strictEqual(missingFields.status, 400, "PATCH without quotationId must be 400");
    assert.strictEqual((await missingFields.json()).error.code, "VALIDATION_ERROR");

    const badStatus = await PATCH(patchRequest({ quotationId: "quo-201", status: "PROMOTED" }));
    assert.strictEqual(badStatus.status, 400, "PATCH with a non-decision status must be 400");
    assert.strictEqual((await badStatus.json()).error.code, "VALIDATION_ERROR");

    // Unknown quotation -> 404 (demo-buyer fallback session passes the auth gate)
    const notFound = await PATCH(patchRequest({ quotationId: "quo-nope", status: "ACCEPTED" }));
    assert.strictEqual(notFound.status, 404, "PATCH on unknown quotation must be 404");
    assert.strictEqual((await notFound.json()).error.code, "NOT_FOUND");

    // Object-level authorization: a session that is NOT the requirement owner gets 403
    const foreignPatch = await PATCH(patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }, attackerCookie()));
    assert.strictEqual(foreignPatch.status, 403, "Non-owner session must not act on another buyer's quotation");
    assert.strictEqual((await foreignPatch.json()).error.code, "FORBIDDEN");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-201")!.status, "PENDING", "Forbidden PATCH must not mutate anything");

    // Owner decision persists over HTTP (status body form)
    const ownerPatch = await PATCH(patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }, ownerCookie()));
    assert.strictEqual(ownerPatch.status, 200, "Requirement owner must be able to accept a quotation");
    const ownerJson = await ownerPatch.json();
    assert.strictEqual(ownerJson.success, true);
    assert.strictEqual(ownerJson.data.quotation.status, "ACCEPTED");
    assert.strictEqual(ownerJson.data.requirement.id, "rfq-101");
    assert.strictEqual(ownerJson.data.requirement.status, "ACCEPTED", "Accepting a quotation must award the requirement");
    assert.deepStrictEqual(
      { quoteAmount: ownerJson.data.quotation.quoteAmount, gstAmount: ownerJson.data.quotation.gstAmount, totalAmount: ownerJson.data.quotation.totalAmount },
      { quoteAmount: 290000, gstAmount: 52200, totalAmount: 342200 },
      "PATCH must never recompute or drift the frozen invoice amounts"
    );

    // Double-award over HTTP -> 409 conflict, losing quote untouched
    const httpDoubleAward = await PATCH(patchRequest({ quotationId: "quo-202", status: "ACCEPTED" }, ownerCookie()));
    assert.strictEqual(httpDoubleAward.status, 409, "Second accept for the same requirement must be 409");
    const doubleAwardJson = await httpDoubleAward.json();
    assert.strictEqual(doubleAwardJson.error.code, "QUOTE_ALREADY_ACCEPTED");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-202")!.status, "PENDING", "409 double-award must not mutate the losing quote");

    // `action` alias form still resolves (REJECT), on a still-pending quote
    const actionPatch = await PATCH(patchRequest({ quotationId: "quo-202", action: "reject" }, ownerCookie()));
    assert.strictEqual(actionPatch.status, 200, "action: reject alias must work");
    assert.strictEqual((await actionPatch.json()).data.quotation.status, "REJECTED", "action: reject must persist REJECTED status");
  } finally {
    restoreStores(snap);
  }

  // 6c2. PATCH under the live-data posture (DATA_ADAPTER=postgres): the cookie-less
  // demo affordance must deactivate cleanly — unauthorized, no store mutation.
  snap = snapshotStores();
  try {
    RUNTIME_ENV.DATA_ADAPTER = "postgres";
    const guestPatch = await PATCH(patchRequest({ quotationId: "quo-nope", status: "ACCEPTED" }));
    assert.strictEqual(guestPatch.status, 401, "Cookie-less PATCH must be 401 once the demo fallback is deactivated");
    assert.strictEqual((await guestPatch.json()).error.code, "UNAUTHORIZED");
    assert.strictEqual(IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-201")!.status, "PENDING", "Live-posture guest PATCH must not mutate anything");
  } finally {
    restoreStores(snap);
    RUNTIME_ENV.DATA_ADAPTER = "local-fallback";
  }

  // 6d. GET /api/quotations — list contract & filters survive the new PATCH handler
  snap = snapshotStores();
  try {
    const all = await GET(new NextRequest("http://localhost:3000/api/quotations"));
    const allJson = await all.json();
    assert.strictEqual(allJson.success, true);
    assert.strictEqual(allJson.data.length, IN_MEMORY_QUOTATIONS.length, "Unfiltered GET must list every quotation");
    assert.strictEqual(allJson.meta.total, 4, "Seeded store must report 4 quotations in meta");

    const filtered = await GET(new NextRequest("http://localhost:3000/api/quotations?requirementId=rfq-101&status=PENDING"));
    const filteredJson = await filtered.json();
    assert.ok(filteredJson.data.length > 0, "Filtered GET must return matches");
    for (const q of filteredJson.data) {
      assert.strictEqual(q.requirementId, "rfq-101", "requirementId filter must be applied");
      assert.strictEqual(q.status, "PENDING", "status filter must be applied");
    }
  } finally {
    restoreStores(snap);
  }

  // 6e. POST /api/quotations — server-side GST math, duplicate & award guards
  snap = snapshotStores();
  try {
    function postRequest(body: unknown) {
      return new NextRequest("http://localhost:3000/api/quotations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    }

    const missing = await POST(postRequest({ requirementId: "rfq-101" }));
    assert.strictEqual(missing.status, 400, "POST without required fields must be 400");
    assert.strictEqual((await missing.json()).error.code, "VALIDATION_ERROR");

    const unknownRfq = await POST(postRequest({ requirementId: "rfq-nope", sellerBusinessName: "Probe Co.", quoteAmount: 10000, terms: "t" }));
    assert.strictEqual(unknownRfq.status, 404, "POST against unknown requirement must be 404");

    const awardedRfq = await POST(postRequest({ requirementId: "rfq-102", sellerBusinessName: "Probe Co.", quoteAmount: 10000, terms: "t" }));
    assert.strictEqual(awardedRfq.status, 409, "POST against an ACCEPTED requirement must be blocked");
    assert.strictEqual((await awardedRfq.json()).error.code, "RFQ_NOT_ACTIVE");

    const fresh = await POST(postRequest({ requirementId: "rfq-101", sellerBusinessName: "A10 Probe Industries", quoteAmount: 100000, gstRate: 18, terms: "Probe terms" }));
    assert.strictEqual(fresh.status, 200, "Valid POST must succeed");
    const freshJson = await fresh.json();
    assert.strictEqual(freshJson.data.status, "PENDING", "New quotation must start PENDING");
    assert.strictEqual(freshJson.data.gstAmount, 18000, "Persisted quote must carry server-computed GST");
    assert.strictEqual(freshJson.data.totalAmount, 118000, "Persisted quote must carry server-computed invoice total");

    const openRfq = IN_MEMORY_RFQS.find((r) => r.id === "rfq-101")!;
    assert.strictEqual(openRfq.quotesCount, 4, "Accepting a bid must increment the requirement's quote count");
    assert.strictEqual(openRfq.status, "QUOTED", "First bid on an OPEN requirement must move it to QUOTED");

    const duplicate = await POST(postRequest({ requirementId: "rfq-101", sellerBusinessName: "A10 Probe Industries", quoteAmount: 90000, terms: "Retry probe" }));
    assert.strictEqual(duplicate.status, 409, "Duplicate active bid from the same business must be blocked");
    assert.strictEqual((await duplicate.json()).error.code, "DUPLICATE_QUOTATION");

    // Action alias forms over the PATCH route: accept via action word — the
    // cookie-less requester resolves to the designated demo buyer (F-002).
    const acceptViaAction = await PATCH(patchRequest({ quotationId: freshJson.data.id, action: "accept" }));
    assert.strictEqual(acceptViaAction.status, 200, "action: accept alias must work (demo-previewBuyer session, no cookie)");
    assert.strictEqual((await acceptViaAction.json()).data.quotation.status, "ACCEPTED", "action: accept must persist ACCEPTED status");
  } finally {
    restoreStores(snap);
  }

  // 6f. Phase-4 hardening F-001 — contact shielding: masked vs unmasked GET by session state
  snap = snapshotStores();
  try {
    const prevNodeEnv = process.env.NODE_ENV;
    RUNTIME_ENV.NODE_ENV = "production"; // probe a fully anonymous, demo-fallback-free runtime
    try {
      // Anonymous requester (no cookie): commercial comparison data stays usable,
      // private seller contact must be masked and never leak raw.
      const anon = await GET(routeGetRequest());
      const anonJson = await anon.json();
      assert.strictEqual(anonJson.success, true);
      const anonQuote = (anonJson.data as QuotationPayloadRow[]).find((q) => q.id === "quo-201")!;
      assert.strictEqual(anonQuote.contactShielded, true, "Anonymous GET must return a shielded payload");
      assert.strictEqual(anonQuote.sellerPhone, "+91 98••• •••••", "Anonymous GET must carry the masked phone form");
      assert.ok(!anonQuote.sellerPhone.includes("9814012345"), "Raw seller phone must never leak to anonymous callers");
      assert.strictEqual(anonQuote.sellerBusinessName, "Bharat Fasteners & Alloys Ltd.", "Supplier business name must stay public");
      assert.strictEqual(anonQuote.quoteAmount, 290000, "Base amount must stay usable without a session");
      assert.strictEqual(anonQuote.gstAmount, 52200, "GST breakdown must stay usable without a session");
      assert.strictEqual(anonQuote.totalAmount, 342200, "Invoice total must stay usable without a session");

      // A session that owns nothing: masked too — no ownership, no contact.
      const noRights = await GET(routeGetRequest(attackerCookie()));
      const noRightsQuote = ((await noRights.json()).data as QuotationPayloadRow[]).find((q) => q.id === "quo-201")!;
      assert.strictEqual(noRightsQuote.contactShielded, true, "Non-owning session must not unlock seller contact");
      assert.ok(!noRightsQuote.sellerPhone.includes("9814012345"), "Raw phone must stay masked for non-owners");

      // ADMIN platform session: may see all contact details.
      const admin = await GET(routeGetRequest(adminCookie()));
      const adminQuote = ((await admin.json()).data as QuotationPayloadRow[]).find((q) => q.id === "quo-201")!;
      assert.strictEqual(adminQuote.contactShielded, false, "ADMIN session must see the full payload");
      assert.strictEqual(adminQuote.sellerPhone, "+919814012345", "Admin sessions receive raw seller contact");

      // The quoting business itself: may read contact details of its own bid only.
      const ownBid = await GET(routeGetRequest(sellerSelfCookie()));
      const ownRows = (await ownBid.json()).data as QuotationPayloadRow[];
      const ownQuote = ownRows.find((q) => q.id === "quo-201")!;
      assert.strictEqual(ownQuote.contactShielded, false, "Submitting seller may inspect its own quotation contact");
      assert.strictEqual(ownQuote.sellerPhone, "+919814012345");
      const foreignSellerQuote = ownRows.find((q) => q.id === "quo-202")!; // Southline's bid is not theirs
      assert.strictEqual(foreignSellerQuote.contactShielded, true, "Other sellers' bids stay masked for a seller session");
      assert.ok(!foreignSellerQuote.sellerPhone.includes("9841077881"), "Competing sellers' phones must stay masked");
    } finally {
      restoreNodeEnv(prevNodeEnv);
    }

    // Demo/preview mode: a cookie-less request resolves the demo buyer
    // (`usr_buyer_delhi`), who legitimately owns the seeded RFQs — so the
    // contact unlock is session-scoped ownership, not a shielding bypass.
    const demoVisitor = await GET(routeGetRequest());
    const demoVisitorQuote = ((await demoVisitor.json()).data as QuotationPayloadRow[]).find(
      (q) => q.id === "quo-201"
    )!;
    assert.strictEqual(demoVisitorQuote.contactShielded, false, "Demo buyer identity owns rfq-101 → contact unlocked for the demo matrix");
    assert.strictEqual(demoVisitorQuote.sellerPhone, "+919814012345", "Demo buyer receives raw contact for OWNED RFQs only");

    // Authenticated requirement owner: full payload incl. raw contact.
    const owner = await GET(routeGetRequest(ownerCookie()));
    const ownerQuote = ((await owner.json()).data as QuotationPayloadRow[]).find((q) => q.id === "quo-201")!;
    assert.strictEqual(ownerQuote.contactShielded, false, "Owning buyer must never be shielded on their own RFQ");
    assert.strictEqual(ownerQuote.sellerPhone, "+919814012345");
  } finally {
    restoreStores(snap);
  }

  // 6g. Phase-4 hardening F-002 — PATCH session gating: 401/403 paths vs demo-buyer success
  snap = snapshotStores();
  try {
    // resolveDemoSession contract at unit level.
    const anonResolution = resolveDemoSession(routeGetRequest());
    assert.strictEqual(anonResolution.source, "demo-preview", "Cookie-less suite runtime must map to the demo identity (local adapter, non-production)");
    assert.strictEqual(anonResolution.user?.id, DEMO_PREVIEW_BUYER_ID, "Demo fallback must resolve the usr_buyer_delhi seed buyer");
    const attackerResolution = resolveDemoSession(routeGetRequest(attackerCookie()));
    assert.strictEqual(attackerResolution.source, "session-cookie", "A real cookie must never be swapped for the demo identity");
    assert.notStrictEqual(attackerResolution.user?.id, DEMO_PREVIEW_BUYER_ID, "Wrong-owner cookies must never escalate to the demo buyer");

    // maskSellerContact formatting contract (F-001).
    assert.strictEqual(maskSellerContact("+919814012345"), "+91 98••• •••••");
    assert.strictEqual(maskSellerContact("+91 98140 12345"), "+91 98••• •••••");
    assert.strictEqual(maskSellerContact("+91-Seller"), "+91 98••• •••••");
    assert.strictEqual(maskSellerContact(), "+91 98••• •••••");

    const prevNodeEnv = process.env.NODE_ENV;
    RUNTIME_ENV.NODE_ENV = "production"; // probe: demo fallback deactivated (postgres/production posture)
    try {
      // No session at all → 401, and nothing mutates.
      const prodAnonPatch = await PATCH(patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }));
      assert.strictEqual(prodAnonPatch.status, 401, "Cookie-less PATCH must be 401 once the demo fallback is inactive");
      assert.strictEqual((await prodAnonPatch.json()).error.code, "UNAUTHORIZED");
      assert.strictEqual(
        IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-201")!.status,
        "PENDING",
        "401 must not mutate the quotation"
      );

      // Wrong-owner session → 403 in EVERY mode; the demo fallback never
      // substitutes for a real, non-owning session.
      const prodWrongOwner = await PATCH(patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }, attackerCookie()));
      assert.strictEqual(prodWrongOwner.status, 403, "Wrong-owner session must stay 403 even when a demo fallback would be available");
      assert.strictEqual((await prodWrongOwner.json()).error.code, "FORBIDDEN");
      assert.strictEqual(
        IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-201")!.status,
        "PENDING",
        "403 must not mutate the quotation"
      );
    } finally {
      restoreNodeEnv(prevNodeEnv);
    }

    // Demo mode: cookie-less requester acts as the demo buyer (usr_buyer_delhi
    // owns rfq-101) → the decision succeeds and persists.
    const demoDecision = await PATCH(patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }));
    assert.strictEqual(demoDecision.status, 200, "Cookie-less preview decisions must succeed as the demo buyer");
    const demoJson = await demoDecision.json();
    assert.strictEqual(demoJson.success, true);
    assert.strictEqual(demoJson.data.quotation.status, "ACCEPTED");
    assert.strictEqual(demoJson.data.requirement.status, "ACCEPTED");
  } finally {
    restoreStores(snap);
    if (ambientDataAdapter === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
    else RUNTIME_ENV.DATA_ADAPTER = ambientDataAdapter;
  }

  // 6h. [ADR-008 — A5 shield hardening D1/D2] Demo-adapter write-response
  // parity: POST/PATCH responses on the quotation engine and the RFQ
  // INSERT response must travel through the exact same F-001 payload builder
  // the GET feeds use (owner-of-RFQ / quoting-business / ADMIN-STAFF unlock;
  // every other caller masked). The postgres counterparts of these probes run
  // against the live tables in the 8f battery.
  console.log("[TEST 6h] Testing ADR-008 write-response shielding (demo adapter)...");
  snap = snapshotStores();
  const ambientDataAdapter6h = RUNTIME_ENV.DATA_ADAPTER;
  RUNTIME_ENV.DATA_ADAPTER = "local-fallback";
  try {
    const rfqRoute6h = await import("../../src/app/api/rfq/route");

    function rfqPostRequest(body: unknown, cookie?: string) {
      return new NextRequest("http://localhost:3000/api/rfq", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      });
    }

    interface RfqPayloadRow {
      id: string;
      buyerId: string;
      buyerName: string;
      buyerPhone: string;
      contactShielded: boolean;
    }

    // [D2] RFQ INSERT response — the demo poster (visitor with no cookie)
    // holds no authorized session for the guest-owned row: shielded.
    const guestRow = ((await (await rfqRoute6h.POST(
      rfqPostRequest({
        title: "6h shield probe — anonymous poster row",
        description: "ADR-008 demo battery",
        quantity: 1,
        unit: "units",
        deliveryPincode: "110001",
      })
    )).json()).data as RfqPayloadRow);
    assert.strictEqual(guestRow.contactShielded, true, "Cookie-less demo RFQ POST response must arrive shielded");
    assert.strictEqual(guestRow.buyerPhone, "+91 98••• •••••", "Anonymous INSERT response carries the masked shield form");

    // [D2] An authenticated poster owns the row they create: raw contact
    // unlocked on the INSERT response (same rule as the GET feed).
    const ownerDemoRfq = ((await (await rfqRoute6h.POST(
      rfqPostRequest({
        title: "6h shield probe — owner poster row",
        description: "ADR-008 demo battery",
        quantity: 2,
        unit: "units",
        deliveryPincode: "110001",
      }, ownerCookie())
    )).json()).data as RfqPayloadRow);
    assert.strictEqual(ownerDemoRfq.contactShielded, false, "The creating buyer owns their INSERT response row");
    assert.strictEqual(ownerDemoRfq.buyerPhone, "+919811122233", "Owner keeps raw buyer contact on their own row");
    assert.strictEqual(ownerDemoRfq.buyerName, "Rajiv Sharma", "Buyer identity context necessarily stays public");

    // [D2] Demo GET feed mirrors the identity rules: the attacker session may
    // not harvest the rows above, the owner may read their own.
    const attackerFeed6h = ((await (await rfqRoute6h.GET(
      new NextRequest("http://localhost:3000/api/rfq", { headers: { cookie: attackerCookie() } })
    )).json()).data as RfqPayloadRow[]);
    assert.ok(
      attackerFeed6h.every((row) => row.contactShielded === true && row.buyerPhone === "+91 98••• •••••"),
      "Foreign sessions must see every seeded/demo RFQ row masked"
    );
    assert.ok(
      attackerFeed6h.every((row) => !row.buyerPhone.includes("981122233"),),
      "The demo buyer's raw phone must never leak to a foreign session"
    );

    const ownerFeed6h = ((await (await rfqRoute6h.GET(
      new NextRequest("http://localhost:3000/api/rfq", { headers: { cookie: ownerCookie() } })
    )).json()).data as RfqPayloadRow[]);
    const ownerOwnRows6h = ownerFeed6h.filter((row) => row.buyerId === "usr_buyer_delhi");
    assert.ok(ownerOwnRows6h.length >= 3, "The demo buyer owns the seeded rows plus their 6h probe row");
    assert.ok(
      ownerOwnRows6h.every((row) => row.contactShielded === false && row.buyerPhone === "+919811122233"),
      "The owning buyer must see raw contact on all of their own requirement rows"
    );
    const foreignRowForOwner = ownerFeed6h.find((row) => row.buyerId !== "usr_buyer_delhi")!;
    assert.strictEqual(foreignRowForOwner.contactShielded, true, "Foreign rows stay masked even for a sessioned owner");

    // [D1] Demo quotation POST response — a foreign session submitting a bid
    // (naming any business) stays masked; the requirement owner posting stays
    // unmasked, consistent with their GET feed.
    const foreignDemoBid = ((await (await POST(
      new NextRequest("http://localhost:3000/api/quotations", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: attackerCookie() },
        body: JSON.stringify({
          requirementId: "rfq-101",
          sellerBusinessName: "6h Foreign Bid Co.",
          quoteAmount: 20000,
          gstRate: 18,
          terms: "6h foreign probe",
        }),
      })
    )).json()).data as QuotationPayloadRow);
    assert.strictEqual(foreignDemoBid.contactShielded, true, "Foreign-session demo bid response must be shielded");
    assert.strictEqual(foreignDemoBid.sellerPhone, "+91 98••• •••••", "Foreign bid responses only ever carry the masked shield form");
    // Demo row ids are ms-stamped; space the two bids so their ids cannot
    // collide (the PATCH below keys on the owner bid's id).
    await new Promise((resolve) => setTimeout(resolve, 3));
    const ownerDemoBid = ((await (await POST(
      new NextRequest("http://localhost:3000/api/quotations", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie() },
        body: JSON.stringify({
          requirementId: "rfq-101",
          sellerBusinessName: "6h Owner Bid Co.",
          quoteAmount: 21000,
          gstRate: 18,
          terms: "6h owner probe",
        }),
      })
    )).json()).data as QuotationPayloadRow);
    assert.strictEqual(ownerDemoBid.contactShielded, false, "The RFQ owner stays unlocked for their own feed (ADR-008 §2, GET-consistency)");
    assert.strictEqual(ownerDemoBid.sellerPhone, "+91-Seller", "Owner unlock preserves the demo placeholder — owned rows are unmasked");

    // [D1] Demo PATCH decision response — the owner unlocking a quotation
    // stays consistent with their GET feed (unmasked + shield flag present).
    const demoAward = await PATCH(patchRequest({ quotationId: ownerDemoBid.id, status: "ACCEPTED" }, ownerCookie()));
    assert.strictEqual(demoAward.status, 200);
    const demoAwardJson = await demoAward.json();
    assert.strictEqual(demoAwardJson.data.quotation.contactShielded, false, "Owner-award response stays builder-governed and unmasked for the owner");
    assert.strictEqual(demoAwardJson.data.quotation.sellerPhone, "+91-Seller");
    assert.strictEqual(demoAwardJson.data.requirement.status, "ACCEPTED", "Award lifecycle contract unchanged by the shielding pass");
  } finally {
    restoreStores(snap);
    if (ambientDataAdapter6h === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
    else RUNTIME_ENV.DATA_ADAPTER = ambientDataAdapter6h;
  }

  // 7. Test A1 Database Layer Integrity & Seeder Counts
  console.log("[TEST 8/9] Testing A1 Database Layer & Seeder Relational Integrity...");
  const { prisma } = await import("../../src/lib/db");
  const userCount = await prisma.user.count();
  const listingCount = await prisma.listing.count();
  const rfqCount = await prisma.buyRequirement.count();
  const quoteCount = await prisma.quotation.count();
  assert.ok(userCount >= 10, "Database must contain seeded users");
  assert.ok(listingCount >= 10, "Database must contain seeded listings");
  assert.ok(rfqCount >= 1, "Database must contain seeded RFQ");
  assert.ok(quoteCount >= 1, "Database must contain seeded quotation");
  await prisma.$disconnect();

  // 8b. Phase-1 cutover — adapter detection & explicit DATA_ADAPTER override
  console.log("[TEST 8b] Testing A1 adapter detection & explicit DATA_ADAPTER override...");
  const dbModule = await import("../../src/lib/db");
  RUNTIME_ENV.DATA_ADAPTER = "postgres";
  try {
    assert.strictEqual(dbModule.getActiveDataAdapter(), "postgres", "DATA_ADAPTER=postgres must force the postgres adapter");
  } finally {
    RUNTIME_ENV.DATA_ADAPTER = "local-fallback";
  }
  assert.strictEqual(
    dbModule.getActiveDataAdapter(),
    "local-fallback",
    "DATA_ADAPTER=local-fallback must force the SQLite/preview adapter"
  );
  delete RUNTIME_ENV.DATA_ADAPTER;
  // Precedence fix: a configured non-file DATABASE_URL (live PostgreSQL target)
  // must outrank stale SQLite artifacts left by an earlier `db:local:setup`,
  // so a machine that later installs a real Postgres daemon is not silently
  // pinned to the preview adapter.
  const prevDbUrl = RUNTIME_ENV.DATABASE_URL;
  const prevUseSqlite = RUNTIME_ENV.USE_SQLITE;
  RUNTIME_ENV.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/merchant_india?schema=public";
  try {
    assert.strictEqual(
      dbModule.getActiveDataAdapter(),
      "postgres",
      "Configured non-file DATABASE_URL must outrank bundle artifact presence"
    );
  } finally {
    RUNTIME_ENV.DATABASE_URL = prevDbUrl;
  }
  RUNTIME_ENV.USE_SQLITE = "true";
  try {
    assert.strictEqual(
      dbModule.getActiveDataAdapter(),
      "local-fallback",
      "Explicit USE_SQLITE=true must still win over a configured PostgreSQL URL"
    );
  } finally {
    RUNTIME_ENV.USE_SQLITE = prevUseSqlite;
  }
  // Default resolution (no override) is a valid adapter mode in any environment.
  assert.ok(
    ["local-fallback", "postgres"].includes(dbModule.getActiveDataAdapter()),
    "No-override resolution must fall back to the default precedence chain"
  );

  // 8c. Phase-1 cutover — catalog read services (DB vs preview sources)
  console.log("[TEST 8c] Testing Phase-1 catalog read cutover (listings/categories read services)...");
  const catalogReads = await import("../../src/modules/listings/catalog-reads");

  // Default adapter posture first, BEFORE any env mutation.
  const defaultAdapter = dbModule.getActiveDataAdapter();
  const defaultCategories = await catalogReads.listCatalogCategories();
  const defaultListings = await catalogReads.listCatalogListings();
  if (defaultAdapter === "local-fallback") {
    assert.strictEqual(defaultCategories.source, "preview", "local-fallback adapter must serve the static preview taxonomy");
    assert.strictEqual(defaultListings.source, "preview", "local-fallback adapter must serve the static preview catalog");
  }
  assert.ok(defaultCategories.categories.length >= 4, "Category tree must expose top-level nodes in any mode");
  assert.ok(
    defaultCategories.categories.every((c) => Array.isArray(c.subcategories)),
    "Category nodes must carry subcategory arrays"
  );
  assert.ok(defaultListings.listings.length >= 10, "Catalog read service must return the merged catalog in any mode");

  const detailHit = await catalogReads.findCatalogListing("lst-fasteners-01");
  assert.ok(detailHit.listing, "Known static id must resolve through the read service");
  assert.strictEqual(detailHit.listing!.businessId, "biz-bharat-fasteners");
  assert.ok(detailHit.listing!.sellerContact && detailHit.listing!.sellerContact.phone, "Read service row keeps server-side contact detail for route-level shielding");

  // Explicit postgres override: reads must SUCCEED (live adapter or graceful
  // preview degradation) and never crash the public API surface.
  RUNTIME_ENV.DATA_ADAPTER = "postgres";
  try {
    const forcedListings = await catalogReads.listCatalogListings();
    assert.ok(
      forcedListings.source === "database" || forcedListings.source === "preview",
      "Forced postgres read must report a valid source"
    );
    assert.ok(forcedListings.listings.length >= 10, "Forced postgres read must still return the catalog");
    const sample = forcedListings.listings[0];
    for (const field of ["id", "title", "type", "categorySlug", "businessName", "description"] as const) {
      assert.ok((sample as unknown as Record<string, unknown>)[field], `DB/preview row must expose ${field}`);
    }
    const forcedCategories = await catalogReads.listCatalogCategories();
    assert.ok(
      forcedCategories.source === "database" || forcedCategories.source === "preview",
      "Forced postgres categories read must report a valid source"
    );
    assert.ok(forcedCategories.categories.length >= 4, "Forced postgres categories read must still return nodes");
  } finally {
    delete RUNTIME_ENV.DATA_ADAPTER;
  }

  // 8d. Phase-1 cutover — /api/listings route keeps its shielding contract in both modes
  console.log("[TEST 8d] Testing /api/listings route contact-shielding post-cutover...");
  const listingsRoute = await import("../../src/app/api/listings/route");
  const anonRouteRes = await listingsRoute.GET(new NextRequest("http://localhost:3000/api/listings"));
  const anonRouteJson = await anonRouteRes.json();
  assert.strictEqual(anonRouteJson.success, true);
  assert.ok(anonRouteJson.meta.dataAdapter === "preview" || anonRouteJson.meta.dataAdapter === "database", "meta.dataAdapter must report the source of truth");
  assert.ok(anonRouteJson.data.length >= 10, "Route must return the merged catalog");
  for (const row of anonRouteJson.data) {
    assert.strictEqual(row.contactShielded, true, "Anonymous callers must receive shielded rows");
    assert.ok(!("sellerContact" in row), "sellerContact must be stripped for anonymous callers");
    assert.strictEqual(row.maskedPhone, "+91 98••• •••••", "Anonymous rows must carry the masked phone form");
  }
  const authedRouteRes = await listingsRoute.GET(
    new NextRequest("http://localhost:3000/api/listings", {
      headers: { cookie: ownerCookie() },
    })
  );
  const authedRouteJson = await authedRouteRes.json();
  assert.strictEqual(authedRouteJson.meta.isAuthenticated, true, "Authed rows report isAuthenticated");
  assert.ok(
    authedRouteJson.data.some((row: { contactShielded: boolean }) => row.contactShielded === false),
    "Authed rows must unlock contact shielding"
  );

  // 8e. Phase-1 cutover — /api/categories DB shape contract for onboarding consumers
  console.log("[TEST 8e] Testing /api/categories route response post-cutover...");
  const categoriesRoute = await import("../../src/app/api/categories/route");
  const categoriesRes = await categoriesRoute.GET();
  const categoriesJson = await categoriesRes.json();
  assert.strictEqual(categoriesJson.success, true);
  assert.ok(Array.isArray(categoriesJson.data) && categoriesJson.data.length >= 4, "Categories route must list top-level nodes");
  assert.ok(
    categoriesJson.data.every(
      (c: { id: string; name: string; slug: string; type: string; subcategories?: unknown[] }) =>
        c.id && c.name && c.slug && ["PRODUCT", "SERVICE", "BOTH"].includes(c.type)
    ),
    "Every category node exposes the onboarding CategoryOption contract fields"
  );

  // 8f. Phase-1.5 write cutover — RFQ & quotation persistence on the
  // PostgreSQL adapter. Runs against the live local DB like block 8 (prisma-
  // backed), but SKIPS cleanly when PostgreSQL is unreachable so CI without a
  // DB stays green. Every probe row + in-memory notification created here is
  // deleted/restored, so seed counts stay clean across suite runs.
  console.log("[TEST 8f] Testing Phase-1.5 RFQ/quotations write cutover (PostgreSQL adapter)...");
  const pgDb = await import("../../src/lib/db");
  const notifications8f = await import("../../src/modules/messaging/notifications");
  let pgReachable = false;
  try {
    await pgDb.prisma.$queryRaw`SELECT 1`;
    pgReachable = true;
  } catch (dbErr) {
    console.warn(
      "[TEST 8f] SKIPPED — PostgreSQL unreachable in this environment:",
      String(dbErr).slice(0, 120)
    );
  }

  if (pgReachable) {
    const rfqRoute = await import("../../src/app/api/rfq/route");
    const quotationsRoute = await import("../../src/app/api/quotations/route");

    function pgJsonRequest(url: string, method: string, body?: unknown, cookie?: string) {
      return new NextRequest(url, {
        method,
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }

    const adapterBefore8f = RUNTIME_ENV.DATA_ADAPTER;
    const notificationsBefore8f = structuredClone(notifications8f.IN_MEMORY_NOTIFICATIONS);
    const baselineRfqCount = await pgDb.prisma.buyRequirement.count();
    const baselineQuoteCount = await pgDb.prisma.quotation.count();
    const baselinePendingCount = await pgDb.prisma.quotation.count({ where: { status: "PENDING" } });
    const baselineAcceptedCount = await pgDb.prisma.quotation.count({ where: { status: "ACCEPTED" } });
    /** Only dynamically created probe DB ids are swept — seeded rows are never touched. */
    const probeRfqIds: string[] = [];
    const probeQuoteIds: string[] = [];
    const probeNotificationKeys: string[] = [];

    RUNTIME_ENV.DATA_ADAPTER = "postgres";
    try {
      // --- 8f.1 RFQ creation into the table + payload contract parity ------
      const rfqRes = await rfqRoute.POST(
        pgJsonRequest("http://localhost:3000/api/rfq", "POST", {
          title: "A5 Phase-1.5 cutover probe — 25 ton hydraulic jack units",
          categorySlug: "industrial-machinery-tools",
          categoryName: "Industrial Machinery & Tools",
          description: "Live-adapter write-path probe from the QA suite.",
          quantity: 25,
          unit: "units",
          targetBudget: 460000,
          deliveryPincode: "141003",
          deliveryCity: "Ludhiana",
          deliveryState: "Punjab",
        }, ownerCookie())
      );
      assert.strictEqual(rfqRes.status, 200, "PG RFQ POST must succeed for a sessioned buyer");
      const probeRfq = (await rfqRes.json()).data as BuyRequirementItem;
      assert.ok(probeRfq.id, "PG-created RFQ carries a DB id");
      assert.ok(!IN_MEMORY_RFQS.some((r) => r.id === probeRfq.id), "Probe must be a DB row, not a demo-store row");
      assert.strictEqual(probeRfq.buyerId, "usr_buyer_delhi", "Session buyer must own the inserted row");
      assert.strictEqual(probeRfq.buyerName, "Rajiv Sharma (Precision Tools Pvt Ltd)");
      assert.strictEqual(probeRfq.status, "OPEN");
      assert.strictEqual(probeRfq.quotesCount, 0);
      assert.strictEqual(probeRfq.deliveryCity, "Ludhiana", "Delivery city must persist on the table");
      assert.strictEqual(probeRfq.deliveryState, "Punjab");
      assert.strictEqual(probeRfq.categorySlug, "industrial-machinery-tools", "Category FK resolves from the taxonomized slug");
      assert.strictEqual(probeRfq.categoryName, "Industrial Machinery & Tools");
      probeRfqIds.push(probeRfq.id);

      const probeRow = await pgDb.prisma.buyRequirement.findUnique({
        where: { id: probeRfq.id },
        include: { buyer: { select: { fullName: true } } },
      });
      assert.ok(probeRow, "RFQ must exist in buy_requirements");
      assert.strictEqual(probeRow!.status, "OPEN");
      assert.strictEqual(probeRow!.quotesCount, 0);
      assert.strictEqual(probeRow!.deliveryCity, "Ludhiana");
      assert.strictEqual(probeRow!.buyer!.fullName, "Rajiv Sharma (Precision Tools Pvt Ltd)");

      // Cookie-less PG RFQ POST is refused — registered-buyer gate (ADR-006).
      const anonRfqPost = await rfqRoute.POST(
        pgJsonRequest("http://localhost:3000/api/rfq", "POST", {
          title: "Anonymous must be 401",
          description: "Cookie-less postgres posture",
          quantity: 1,
          unit: "units",
          deliveryPincode: "110001",
        })
      );
      assert.strictEqual(anonRfqPost.status, 401, "Cookie-less RFQ POST must be 401 in postgres mode");
      assert.strictEqual((await anonRfqPost.json()).error.code, "UNAUTHORIZED");

      // GET feed serves table rows incl. the probe + value-parity seeded rows.
      const feedRes = await rfqRoute.GET();
      const feedJson = await feedRes.json();
      assert.strictEqual(feedJson.success, true);
      const feedData = feedJson.data as BuyRequirementItem[];
      assert.ok(feedData.length >= baselineRfqCount + 1, "Feed must expose the DB rows");
      const feedProbe = feedData.find((r) => r.id === probeRfq.id);
      assert.ok(feedProbe, "Probe RFQ must appear in the feed");
      const seedFeedRow = feedData.find((r) => r.id === "rfq-101");
      assert.ok(seedFeedRow && seedFeedRow.deliveryCity === "New Delhi", "Seeded row renders its persisted delivery city");

      // --- 8f.2 Quotation submission → GST math, quotesCount + OPEN→QUOTED.
      const quoteRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: probeRfq.id,
          sellerBusinessId: "biz-ludhiana-steel-traders",
          sellerBusinessName: "Ludhiana Steel Traders",
          quoteAmount: 40000,
          gstRate: 18,
          terms: "Phase-1.5 probe terms",
        }, ownerCookie())
      );
      assert.strictEqual(quoteRes.status, 200, "PG quotation POST must succeed");
      const probeQuote = (await quoteRes.json()).data as QuotationItem;
      probeQuoteIds.push(probeQuote.id);
      assert.strictEqual(probeQuote.requirementId, probeRfq.id);
      assert.strictEqual(probeQuote.status, "PENDING");
      assert.strictEqual(probeQuote.gstAmount, 7200, "Server-computed 18% GST must persist");
      assert.strictEqual(probeQuote.totalAmount, 47200, "Invoice total must carry the computed GST");
      assert.strictEqual(probeQuote.sellerVerified, false, "PENDING-verification businesses stay unverified");
      assert.ok(probeQuote.sellerPhone.startsWith("+91"), "Seller contact resolves from the business owner join");

      const rfqAfter = await pgDb.prisma.buyRequirement.findUnique({ where: { id: probeRfq.id } });
      assert.strictEqual(rfqAfter!.quotesCount, 1, "quotesCount must increment transactionally");
      assert.strictEqual(rfqAfter!.status, "QUOTED", "First bid must advance OPEN → QUOTED");

      // Duplicate business bid → DB-level unique guard surfaces as 409.
      const duplicateRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: probeRfq.id,
          sellerBusinessId: "biz-ludhiana-steel-traders",
          sellerBusinessName: "Ludhiana Steel Traders",
          quoteAmount: 38000,
          gstRate: 18,
          terms: "Duplicate probe",
        }, ownerCookie())
      );
      assert.strictEqual(duplicateRes.status, 409);
      assert.strictEqual((await duplicateRes.json()).error.code, "DUPLICATE_QUOTATION");

      // A different business may still bid on the same requirement. [ADR-008]
      // carries this probe with a REAL seller session (anonymous submissions
      // are now refused 401 — the D3 registered-buyer gate); Bharat's
      // ownership-validated session attributes the bid truthfully via its own
      // business profile.
      const secondRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: probeRfq.id,
          sellerBusinessId: "biz-bharat-fasteners",
          sellerBusinessName: "Bharat Fasteners & Alloys Ltd.",
          quoteAmount: 39000,
          gstRate: 18,
          terms: "Second-bid probe",
        }, bharatOwnerCookie())
      );
      assert.strictEqual(secondRes.status, 200, "A second distinct business may bid");
      const secondQuote = (await secondRes.json()).data as QuotationItem;
      probeQuoteIds.push(secondQuote.id);
      assert.strictEqual(secondQuote.sellerVerified, true, "VERIFIED businesses flag verified");
      const rfqAfterSecond = await pgDb.prisma.buyRequirement.findUnique({ where: { id: probeRfq.id } });
      assert.strictEqual(rfqAfterSecond!.quotesCount, 2);

      // --- 8f.3 Award under SERIALIZABLE transaction — derived ACCEPTED tier.
      const acceptRes = await quotationsRoute.PATCH(
        patchRequest({ quotationId: probeQuote.id, status: "ACCEPTED" }, ownerCookie())
      );
      assert.strictEqual(acceptRes.status, 200, "Owner award must succeed on live rows");
      const acceptJson = await acceptRes.json();
      assert.strictEqual(acceptJson.data.quotation.status, "ACCEPTED");
      assert.strictEqual(acceptJson.data.requirement.status, "ACCEPTED", "Payload must derive the ACCEPTED award tier");

      const dbAwardRow = await pgDb.prisma.quotation.findUnique({ where: { id: probeQuote.id } });
      assert.strictEqual(dbAwardRow!.status, "ACCEPTED");
      const dbAwardedRfq = await pgDb.prisma.buyRequirement.findUnique({ where: { id: probeRfq.id } });
      assert.strictEqual(
        dbAwardedRfq!.status,
        "QUOTED",
        "ADR-006: the DB keeps the award on quotations.status (no RFQStatus.ACCEPTED migration)"
      );

      // Double-award must abort as 409 — never a silent overwrite.
      const doubleAward = await quotationsRoute.PATCH(
        patchRequest({ quotationId: secondQuote.id, status: "ACCEPTED" }, ownerCookie())
      );
      assert.strictEqual(doubleAward.status, 409);
      const doubleAwardJson = await doubleAward.json();
      assert.strictEqual(doubleAwardJson.error.code, "QUOTE_ALREADY_ACCEPTED");
      const loserRow = await pgDb.prisma.quotation.findUnique({ where: { id: secondQuote.id } });
      assert.strictEqual(loserRow!.status, "PENDING", "Double-award must not mutate the losing quote");

      // Terminal accepted quote cannot flip back.
      const flipBack = await quotationsRoute.PATCH(
        patchRequest({ quotationId: probeQuote.id, status: "REJECTED" }, ownerCookie())
      );
      assert.strictEqual(flipBack.status, 409);
      assert.strictEqual((await flipBack.json()).error.code, "INVALID_TRANSITION");

      // Authorization ladder on live rows: wrong-owner 403, cookie-less 401.
      const forbiddenPatch = await quotationsRoute.PATCH(
        patchRequest({ quotationId: secondQuote.id, status: "ACCEPTED" }, attackerCookie())
      );
      assert.strictEqual(forbiddenPatch.status, 403);
      assert.strictEqual((await forbiddenPatch.json()).error.code, "FORBIDDEN");
      const unauthorizedPatch = await quotationsRoute.PATCH(
        patchRequest({ quotationId: secondQuote.id, status: "ACCEPTED" })
      );
      assert.strictEqual(unauthorizedPatch.status, 401);
      assert.strictEqual((await unauthorizedPatch.json()).error.code, "UNAUTHORIZED");

      // Awarded requirement refuses further bids (RFQ_NOT_ACTIVE preserved).
      const postAwardBid = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: probeRfq.id,
          sellerBusinessId: "biz-deccan-paper",
          sellerBusinessName: "Deccan Paper Crafts & Packaging",
          quoteAmount: 50000,
          gstRate: 18,
          terms: "Post-award probe",
        })
      );
      assert.strictEqual(postAwardBid.status, 409);
      assert.strictEqual((await postAwardBid.json()).error.code, "RFQ_NOT_ACTIVE");

      // --- 8f.4 Filtered feed + shielding on DB rows; meta.total = DB count.
      const filteredRes = await quotationsRoute.GET(
        new NextRequest(`http://localhost:3000/api/quotations?requirementId=${probeRfq.id}`)
      );
      const filteredJson = await filteredRes.json();
      assert.strictEqual(filteredJson.data.length, 2, "Requirement filter must expose exactly the two probe bids");
      assert.strictEqual(filteredJson.meta.total, baselineQuoteCount + 2, "meta.total reports the unfiltered DB count");
      assert.strictEqual(filteredJson.meta.pending, baselinePendingCount + 1, "meta.pending counts PENDING rows across the DB");
      assert.strictEqual(filteredJson.meta.accepted, baselineAcceptedCount + 1, "meta.accepted counts ACCEPTED rows across the DB");

      const anonRow = (filteredJson.data as QuotationPayloadRow[]).find((q) => q.id === probeQuote.id)!;
      assert.strictEqual(anonRow.contactShielded, true, "Cookie-less postgres GET keeps the contract shield");
      assert.ok(!anonRow.sellerPhone.includes("9810581184"), "Raw seller phone must never leak anonymously");

      const ownerFiltered = await quotationsRoute.GET(
        new NextRequest(`http://localhost:3000/api/quotations?requirementId=${probeRfq.id}`, {
          headers: { cookie: ownerCookie() },
        })
      );
      const ownerRow = ((await ownerFiltered.json()).data as QuotationPayloadRow[]).find(
        (q) => q.id === probeQuote.id
      )!;
      assert.strictEqual(ownerRow.contactShielded, false, "Owning buyer unlocks seller contact on their RFQ");
      assert.strictEqual(ownerRow.sellerPhone, "+919865775272", "Unmasked contact comes from the DB join (deterministic seeded phone, Phase-1.5)");

      // --- 8f.5 Notification hooks fire on the postgres write path (in-memory log).
      const rfqMatch = notifications8f.IN_MEMORY_NOTIFICATIONS.find(
        (n) => n.eventType === "RFQ_MATCH" && n.meta.rfqId === probeRfq.id
      );
      assert.ok(rfqMatch, "RFQ creation must fan out category-matched notifications");
      assert.ok(
        ["biz-bharat-fasteners", "biz-deccan-paper"].includes(rfqMatch!.recipientId),
        "Recipient ids are the real DB business ids"
      );
      const received = notifications8f.IN_MEMORY_NOTIFICATIONS.find(
        (n) => n.dedupeKey === `quotation-received:${probeQuote.id}`
      );
      assert.ok(received, "Quotation POST must alert the buyer");
      assert.strictEqual(received!.recipientId, "usr_buyer_delhi");
      const decision = notifications8f.IN_MEMORY_NOTIFICATIONS.find(
        (n) => n.dedupeKey === `quotation-decision:${probeQuote.id}:accepted`
      );
      assert.ok(decision, "PATCH accept must notify the winning business");
      assert.strictEqual(decision!.recipientId, "biz-ludhiana-steel-traders");
      probeNotificationKeys.push(`rfq-match:${probeRfq.id}:`);

      // [Phase-1.5 — A6] Notifications are DB-mirrored under the postgres
      // adapter: settle the fire-and-forget persist and verify the mirrors
      // exist with the SAME dedupe keys / recipients before the sweep.
      await new Promise((resolve) => setTimeout(resolve, 250));
      const mirroredMatch = await pgDb.prisma.notification.findFirst({
        where: { dedupeKey: rfqMatch!.dedupeKey },
      });
      assert.ok(mirroredMatch, "RFQ match notifications persist to the notifications table");
      assert.strictEqual(mirroredMatch!.recipientId, rfqMatch!.recipientId);
      const mirroredDecision = await pgDb.prisma.notification.findUnique({
        where: { dedupeKey: `quotation-decision:${probeQuote.id}:accepted` },
      });
      assert.ok(mirroredDecision, "Decision notifications persist to the notifications table");
      assert.strictEqual(mirroredDecision!.recipientId, "biz-ludhiana-steel-traders");

      // --- 8f.6 Ladder preservation on unknown rows (404, not 500).
      const unknownQuote = await quotationsRoute.PATCH(
        patchRequest({ quotationId: "quo-does-not-exist", status: "REJECTED" }, ownerCookie())
      );
      assert.strictEqual(unknownQuote.status, 404);
      assert.strictEqual((await unknownQuote.json()).error.code, "NOT_FOUND");

      const unknownRfqBid = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: "rfq-does-not-exist",
          sellerBusinessName: "Probe Co.",
          quoteAmount: 1000,
          terms: "t",
        })
      );
      assert.strictEqual(unknownRfqBid.status, 404);
      assert.strictEqual((await unknownRfqBid.json()).error.code, "NOT_FOUND");

      // ============ 8f.7 [ADR-008] Contact-shield regression battery ==========
      // D1: quotation POST/PATCH responses route through the F-001 mask pass,
      // with seller attribution validated server-side (session ownership).
      // D2: RFQ feed + INSERT responses mask buyer contact for every
      // unauthorized session. D3: cookie-less quotation POST is 401 (no write).
      // All probe ids land in the shared sweep arrays of this battery.
      const shieldRfqRes = await rfqRoute.POST(
        pgJsonRequest("http://localhost:3000/api/rfq", "POST", {
          title: "A5 contact-shield probe — insulated air duct panels",
          categorySlug: "industrial-machinery-tools",
          categoryName: "Industrial Machinery & Tools",
          description: "D1/D2/D3 regression probe RFQ (ADR-008).",
          quantity: 12,
          unit: "units",
          deliveryPincode: "110001",
          deliveryCity: "New Delhi",
          deliveryState: "Delhi",
        }, ownerCookie())
      );
      assert.strictEqual(shieldRfqRes.status, 200, "Shield-probe RFQ must be creatable by the sessioned owner");
      const shieldRfq = (await shieldRfqRes.json()).data as ShieldedRfqProbeRow;
      probeRfqIds.push(shieldRfq.id);

      // [D2] INSERT response — the creating buyer owns the row: raw contact.
      assert.strictEqual(shieldRfq.contactShielded, false, "Owner INSERT response is builder-governed and unmasked");
      assert.strictEqual(shieldRfq.buyerPhone, "+919811122233", "Owner keeps raw buyer contact on their own INSERT response");
      assert.strictEqual(shieldRfq.buyerName, "Rajiv Sharma (Precision Tools Pvt Ltd)", "Buyer name stays public");

      // [D2] Anonymous feed — masked buyer phone on every exposed row,
      // shielded flag vocabulary, buyer name still public for matching.
      const anonShieldFeed = await rfqRoute.GET();
      const anonShieldRows = (await anonShieldFeed.json()).data as ShieldedRfqProbeRow[];
      const anonShieldRow = anonShieldRows.find((r) => r.id === shieldRfq.id)!;
      assert.strictEqual(anonShieldRow.contactShielded, true, "Anonymous RFQ feed rows must carry the shield");
      assert.strictEqual(anonShieldRow.buyerPhone, "+91 98••• •••••", "Anonymous RFQ feed must carry the masked buyer phone");
      assert.ok(!anonShieldRow.buyerPhone.includes("981122233"), "Raw buyer phone must never leak to anonymous callers");
      assert.strictEqual(anonShieldRow.buyerName, "Rajiv Sharma (Precision Tools Pvt Ltd)", "Buyer name stays public on masked rows");
      const anonSeedRow = anonShieldRows.find((r) => r.id === "rfq-101")!;
      assert.strictEqual(anonSeedRow.contactShielded, true, "Seeded public feed rows mask too");
      assert.ok(!anonSeedRow.buyerPhone.includes("981122233"), "Seeded buyer PII stays shielded on the anonymous feed");

      // [D2] Foreign session — masked (seller-matching visibility: sellers see
      // the masked buyer phone until they are in direct contact).
      const foreignShieldFeed = await rfqRoute.GET(
        new NextRequest("http://localhost:3000/api/rfq", { headers: { cookie: attackerCookie() } })
      );
      const foreignShieldRow = ((await foreignShieldFeed.json()).data as ShieldedRfqProbeRow[]).find(
        (r) => r.id === shieldRfq.id
      )!;
      assert.strictEqual(foreignShieldRow.contactShielded, true, "Foreign sessions never unlock buyer contact");
      assert.ok(!foreignShieldRow.buyerPhone.includes("981122233"), "Foreign session cannot harvest the buyer phone");

      // [D2] Owning buyer session — own rows raw.
      const ownerShieldFeed = await rfqRoute.GET(
        new NextRequest("http://localhost:3000/api/rfq", { headers: { cookie: ownerCookie() } })
      );
      const ownerShieldRow = ((await ownerShieldFeed.json()).data as ShieldedRfqProbeRow[]).find(
        (r) => r.id === shieldRfq.id
      )!;
      assert.strictEqual(ownerShieldRow.contactShielded, false, "The owning buyer sees their own RFQ unmasked");
      assert.strictEqual(ownerShieldRow.buyerPhone, "+919811122233", "Owner sees their own raw buyer phone");

      // [D2] ADMIN/STAFF — full raw visibility across rows.
      const adminShieldFeed = await rfqRoute.GET(
        new NextRequest("http://localhost:3000/api/rfq", { headers: { cookie: adminCookie() } })
      );
      const adminShieldRow = ((await adminShieldFeed.json()).data as ShieldedRfqProbeRow[]).find(
        (r) => r.id === shieldRfq.id
      )!;
      assert.strictEqual(adminShieldRow.contactShielded, false, "ADMIN sessions see raw buyer contact");
      assert.strictEqual(adminShieldRow.buyerPhone, "+919811122233", "ADMIN sessions receive the raw phone");

      // [D3] Cookie-less quotation POST against an OPEN requirement must be
      // refused 401 UNAUTHORIZED with ZERO writes (no quotesCount bump, no
      // lifecycle advance, no DB quotation row, no notifications).
      const quotesBeforeD3 = await pgDb.prisma.quotation.count();
      const shieldRfqBeforeD3 = await pgDb.prisma.buyRequirement.findUnique({ where: { id: shieldRfq.id } });
      assert.strictEqual(shieldRfqBeforeD3!.quotesCount, 0, "Baseline before the anonymous-probe check");
      const anonShieldBid = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: shieldRfq.id,
          sellerBusinessId: "biz-deccan-paper",
          sellerBusinessName: "Deccan Paper Crafts & Packaging",
          quoteAmount: 44000,
          gstRate: 18,
          terms: "Anonymous probe — must be refused",
        })
      );
      assert.strictEqual(anonShieldBid.status, 401, "Cookie-less quotation POST must be 401 in postgres mode (ADR-008)");
      assert.strictEqual((await anonShieldBid.json()).error.code, "UNAUTHORIZED");
      const shieldRfqAfterD3 = await pgDb.prisma.buyRequirement.findUnique({ where: { id: shieldRfq.id } });
      assert.strictEqual(shieldRfqAfterD3!.quotesCount, 0, "The anonymous refusal must not increment quotesCount");
      assert.strictEqual(shieldRfqAfterD3!.status, "OPEN", "The anonymous refusal must not advance the lifecycle");
      assert.strictEqual(await pgDb.prisma.quotation.count(), quotesBeforeD3, "The anonymous refusal must not write a quotation row");

      // [D1 — spoof probe] A sessioned NON-OWNER buyer names another business
      // while bidding: attribution resolves the named business, but the
      // response stays fully masked — naming a business never unlocks its
      // owner's phone (the D1 blocker).
      const spoofRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: shieldRfq.id,
          sellerBusinessId: "biz-suryashakti",
          sellerBusinessName: "SuryaShakti Green Power Solutions",
          quoteAmount: 45500,
          gstRate: 18,
          terms: "Spoof probe terms",
        }, attackerCookie())
      );
      assert.strictEqual(spoofRes.status, 200, "Attribution keeps working for named bids");
      const spoofQuote = (await spoofRes.json()).data as QuotationPayloadRow & { sellerBusinessId: string };
      probeQuoteIds.push(spoofQuote.id);
      assert.strictEqual(spoofQuote.sellerBusinessId, "biz-suryashakti", "The bid stays attributed to the named business");
      assert.strictEqual(spoofQuote.contactShielded, true, "A caller that merely NAMES a business must receive the shield");
      assert.strictEqual(spoofQuote.sellerPhone, "+91 98••• •••••", "Spoof probe receives masked seller contact");
      assert.ok(! spoofQuote.sellerPhone.includes("9825098765"), "Raw owner phone of the named business must never leak");
      assert.strictEqual(spoofQuote.quoteAmount, 45500, "Commercial comparison data stays usable while contact is shielded");
      assert.strictEqual(spoofQuote.gstAmount, 8190, "GST math stays intact on shielded payloads");

      // [D1 — unowned session claim] A session whose businessId claim is NOT
      // owned by the session user defaults to buyer posture: untrusted claim
      // is ignored for exposure; caller-supplied id still attributes (here a
      // different business), and the response is masked.
      const foreignClaimToken = createSessionToken({
        id: "usr_attacker_mumbai",
        phoneNumber: "+919900001111",
        fullName: "Attacker",
        role: "BUYER",
        businessId: "biz-ludhiana-steel-traders", // claim the session does NOT own
      });
      const foreignClaimRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: shieldRfq.id,
          sellerBusinessId: "biz-deccan-paper",
          sellerBusinessName: "Deccan Paper Crafts & Packaging",
          quoteAmount: 46000,
          gstRate: 18,
          terms: "Unowned-claim probe terms",
        }, `mo_session=${foreignClaimToken}`)
      );
      assert.strictEqual(foreignClaimRes.status, 200, "Caller-supplied attribution keeps working in buyer posture");
      const foreignClaimQuote = (await foreignClaimRes.json()).data as QuotationPayloadRow & { sellerBusinessId: string };
      probeQuoteIds.push(foreignClaimQuote.id);
      assert.strictEqual(foreignClaimQuote.sellerBusinessId, "biz-deccan-paper", "Attribution falls through to the caller-supplied business");
      assert.strictEqual(foreignClaimQuote.contactShielded, true, "Unowned business claims never unlock seller contact");
      assert.strictEqual(foreignClaimQuote.sellerPhone, "+91 98••• •••••", "Buyer-posture callers receive masked seller contact");
      assert.ok(!foreignClaimQuote.sellerPhone.includes("9894889735"), "Raw Deccan owner phone must never leak to a spoofed claim");

      // [D1 — truthful seller attribution] A session owning a business wins
      // attribution even when the caller NAMES a foreign business: the named
      // business never receives the bid, and the seller sees only their OWN
      // contact (which they are entitled to). The session user id below is the
      // seeded DB owner of biz-bharat-fasteners, so the PG ownership
      // validation holds (bharatOwnerCookie — see the helper comment).
      const sellerForeignNameRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: shieldRfq.id,
          sellerBusinessId: "biz-ludhiana-steel-traders",
          sellerBusinessName: "Ludhiana Steel Traders",
          quoteAmount: 47000,
          gstRate: 18,
          terms: "Seller foreign-name probe terms",
        }, bharatOwnerCookie())
      );
      assert.strictEqual(sellerForeignNameRes.status, 200);
      const sellerForeignNameQuote = (await sellerForeignNameRes.json()).data as QuotationPayloadRow & { sellerBusinessId: string };
      probeQuoteIds.push(sellerForeignNameQuote.id);
      assert.strictEqual(
        sellerForeignNameQuote.sellerBusinessId,
        "biz-bharat-fasteners",
        "Ownership-validated session business wins attribution over caller-supplied naming"
      );
      assert.strictEqual(sellerForeignNameQuote.contactShielded, false, "The quoting business may inspect its own bid");
      assert.strictEqual(sellerForeignNameQuote.sellerPhone, "+919814012345", "The seller sees their OWN business phone, not the named one");

      // [D1 — GET-consistency, documented in ADR-008 §2] The RFQ owner naming
      // a business stays owner-unmasked on the POST response: the same
      // quotation is already raw to them through the GET feed they own.
      const ownerNamedRes = await quotationsRoute.POST(
        pgJsonRequest("http://localhost:3000/api/quotations", "POST", {
          requirementId: shieldRfq.id,
          sellerBusinessId: "biz-ludhiana-steel-traders",
          sellerBusinessName: "Ludhiana Steel Traders",
          quoteAmount: 46500,
          gstRate: 18,
          terms: "Owner-named probe terms",
        }, ownerCookie())
      );
      assert.strictEqual(ownerNamedRes.status, 200);
      const ownerNamedQuote = (await ownerNamedRes.json()).data as QuotationPayloadRow & { sellerBusinessId: string };
      probeQuoteIds.push(ownerNamedQuote.id);
      assert.strictEqual(ownerNamedQuote.sellerBusinessId, "biz-ludhiana-steel-traders", "Without a session business, caller-supplied id attributes");
      assert.strictEqual(ownerNamedQuote.contactShielded, false, "Owner-of-RFQ unlock mirrors the GET feed (ADR-008 §2)");
      assert.strictEqual(ownerNamedQuote.sellerPhone, "+919865775272", "Owner receives raw seller contact consistent with their GET feed");

      // [D1 — owner award] PATCH accept response: the owner sees the awarded
      // quotation with raw seller contact (same unlock the GET feed applies).
      const shieldAward = await quotationsRoute.PATCH(
        patchRequest({ quotationId: ownerNamedQuote.id, status: "ACCEPTED" }, ownerCookie())
      );
      assert.strictEqual(shieldAward.status, 200, "Owner award must succeed on the shield-probe RFQ");
      const shieldAwardJson = await shieldAward.json();
      assert.strictEqual(shieldAwardJson.data.quotation.status, "ACCEPTED");
      assert.strictEqual(shieldAwardJson.data.quotation.contactShielded, false, "Owner-award response stays unmasked for the owner");
      assert.strictEqual(shieldAwardJson.data.quotation.sellerPhone, "+919865775272", "Award unlock delivers raw seller contact (GET-consistency)");
      assert.strictEqual(shieldAwardJson.data.requirement.status, "ACCEPTED", "Derived award tier keeps the ADR-006 payload contract");

      // The requirement advanced exactly four probe bids (distinct businesses,
      // duplicate guard respected) and the anonymous probe never wrote.
      const shieldRfqEndState = await pgDb.prisma.buyRequirement.findUnique({ where: { id: shieldRfq.id } });
      assert.strictEqual(shieldRfqEndState!.quotesCount, 4, "Exactly the four authorized probe bids must exist");
    } finally {
      // Probe cleanup: quotations first (FK), then the requirements, then the
      // in-memory notification rows created by this battery. Count mismatches
      // warn (never mask an earlier assertion failure) — sweep verification is
      // additionally proven via psql in the runtime smoke.
      try {
        for (const rfqId of probeRfqIds) {
          await pgDb.prisma.quotation.deleteMany({ where: { requirementId: rfqId } });
          await pgDb.prisma.buyRequirement.deleteMany({ where: { id: rfqId } });
          // [Phase-1.5] notifications are DB-mirrored now — sweep this probe's
          // persisted rows (dedupe-key prefixes are rfq/probe-id-scoped).
          await pgDb.prisma.notification.deleteMany({
            where: { OR: [
              { dedupeKey: { startsWith: `rfq-match:${rfqId}:` } },
              { meta: { path: ["rfqId"], equals: rfqId } },
            ] },
          });
        }
        for (const probeNotificationKey of probeNotificationKeys) {
          await pgDb.prisma.notification.deleteMany({ where: { dedupeKey: { startsWith: probeNotificationKey } } });
        }
        for (const probeQuoteId of probeQuoteIds) {
          await pgDb.prisma.notification.deleteMany({
            where: { OR: [
              { dedupeKey: { startsWith: `quotation-received:${probeQuoteId}` } },
              { dedupeKey: { startsWith: `quotation-decision:${probeQuoteId}:` } },
            ] },
          });
        }
      } catch (sweepErr) {
        console.warn("[TEST 8f] Probe sweep encountered a DB error:", sweepErr);
      }
      try {
        const sweptRfqCount = await pgDb.prisma.buyRequirement.count();
        const sweptQuoteCount = await pgDb.prisma.quotation.count();
        if (sweptRfqCount !== baselineRfqCount) {
          console.warn("[TEST 8f] WARNING: RFQ probe sweep did not restore seed counts:", sweptRfqCount, "!=", baselineRfqCount);
        }
        if (sweptQuoteCount !== baselineQuoteCount) {
          console.warn("[TEST 8f] WARNING: quotation probe sweep did not restore seed counts:", sweptQuoteCount, "!=", baselineQuoteCount);
        }
      } catch (countErr) {
        console.warn("[TEST 8f] Probe count verification failed:", countErr);
      }
      notifications8f.IN_MEMORY_NOTIFICATIONS.length = 0;
      notifications8f.IN_MEMORY_NOTIFICATIONS.push(...notificationsBefore8f);
      if (adapterBefore8f === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
      else RUNTIME_ENV.DATA_ADAPTER = adapterBefore8f;
    }
  }

  // 8g. Phase-1.5 messaging write cutover — conversations & messages persisted
  // onto the PostgreSQL adapter (A6 wave). Runs against the live DB like 8f
  // (prisma-backed) and SKIPS cleanly when PostgreSQL is unreachable so CI
  // without a DB stays green. Every probe row (messages / conversations /
  // notifications, in-memory mirror + DB) is deleted/restored afterwards.
  console.log("[TEST 8g] Testing Phase-1.5 messaging write cutover (PostgreSQL adapter)...");
  {
    let pgReachable8g = false;
    try {
      await pgDb.prisma.$queryRaw`SELECT 1`;
      pgReachable8g = true;
    } catch (dbErr) {
      console.warn(
        "[TEST 8g] SKIPPED — PostgreSQL unreachable in this environment:",
        String(dbErr).slice(0, 120)
      );
    }

    if (pgReachable8g) {
      const messagesRoute8g = await import("../../src/app/api/messages/route");
      const notificationsRoute8g = await import("../../src/app/api/notifications/route");
      const notifications8g = notifications8f; // same engine module surface
      const events8g = await import("../../src/modules/messaging/events");

      function pgMessageRequest(
        url: string,
        method: string,
        body?: unknown,
        cookie?: string
      ) {
        return new NextRequest(url, {
          method,
          headers: {
            "content-type": "application/json",
            ...(cookie ? { cookie } : {}),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
      }

      /**
       * A REAL seeded greenfield seller session (the DB row exists) that is a
       * non-participant of the buyer's Acme/Bharat threads — drives the 403
       * participant gate without tripping the stale-session guard.
       */
      function foreignSellerCookie(): string {
        const token = createSessionToken({
          id: "usr_greenfield-agro",
          phoneNumber: "+919800000099",
          fullName: "Greenfield Agro Seller",
          role: "SELLER",
          businessId: "greenfield-agro",
        });
        return `mo_session=${token}`;
      }

      const adapterBefore8g = RUNTIME_ENV.DATA_ADAPTER;
      const mirrorNotifications8g = structuredClone(notifications8g.IN_MEMORY_NOTIFICATIONS);
      const baselineConversationCount = await pgDb.prisma.conversation.count();
      const baselineMessageCount = await pgDb.prisma.message.count();
      const baselineNotificationCount = await pgDb.prisma.notification.count();
      // Sweep floor: any message row in the seeded threads created AFTER this
      // timestamp is by construction a probe of this battery — the finally
      // block purges them even when a mid-battery crash skips the explicit
      // id collection (previously left stale probe rows behind).
      const probeFloor8g = new Date();
      // th-1/th-4's thread previews are mutated by the buyer-post probes and
      // restored verbatim in the finally block (values are not covered by
      // counts, so a swept row can still leave preview residue behind).
      const th1Before = await pgDb.prisma.conversation.findUnique({ where: { id: "th-1" } });
      const th4Before = await pgDb.prisma.conversation.findUnique({ where: { id: "th-4" } });

      /** Probe rows created by this battery — swept in the finally block. */
      const probeConversationIds: string[] = [];
      const probeMessageIds: string[] = [];
      const probeNotificationIds: string[] = [];

      let unsubscribe8g: (() => void) | null = null;

      RUNTIME_ENV.DATA_ADAPTER = "postgres";
      try {
        // --- 8g.1 Anonymous privacy posture: no threads leak without a session.
        const anonBoard = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages")
        );
        assert.strictEqual(anonBoard.status, 200, "Anonymous board GET stays 200 (empty-inbox posture)");
        assert.deepStrictEqual(await anonBoard.json(), { success: true, data: [] }, "Unauthorized users cannot read any conversation");
        const anonThreadRead = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages?conversationId=th-1")
        );
        assert.strictEqual(anonThreadRead.status, 401, "Anonymous single-thread reads are refused");
        assert.strictEqual((await anonThreadRead.json()).error.code, "UNAUTHORIZED");

        // --- 8g.2 Sessioned board serves the seeded demo threads (1:1 map).
        const ownerBoard = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages", { headers: { cookie: ownerCookie() } })
        );
        assert.strictEqual(ownerBoard.status, 200);
        const ownerBoardJson = await ownerBoard.json();
        assert.strictEqual(ownerBoardJson.success, true);
        const board = ownerBoardJson.data as Array<{
          id: string;
          partner: string;
          item: string;
          lastMsg: string;
          time: string;
          verified?: boolean;
          messages: Array<{ id: string; senderId: string; content: string; createdAt: string }>;
        }>;
        assert.ok(board.length >= 4, "Board must surface the seeded threads");
        const acmeThread = board.find((t) => t.id === "th-1");
        assert.ok(acmeThread, "Seeded thread th-1 must persist through the cutover");
        assert.strictEqual(acmeThread!.partner, "Acme Textiles Pvt. Ltd.", "Partner resolves from the seller business join");
        assert.strictEqual(acmeThread!.item, "500 Cotton T-Shirts Plain", "Subject (item context) maps into the payload");
        assert.strictEqual(acmeThread!.verified, true, "VERIFIED businesses flag the badge");
        assert.strictEqual(acmeThread!.messages.length, 3, "Seeded messages load with the thread");
        assert.strictEqual(acmeThread!.lastMsg, th1Before!.lastMessagePreview);
        for (const field of ["id", "senderId", "senderName", "content", "createdAt"] as const) {
          assert.ok(field in acmeThread!.messages[0], `Message payload keeps the MessageItem field ${field}`);
        }
        const southlineThread = board.find((t) => t.id === "th-2");
        assert.ok(southlineThread && southlineThread!.partner === "Southline Engineering");
        const bharatThread = board.find((t) => t.id === "th-4");
        assert.ok(bharatThread && bharatThread!.partner === "Bharat Fasteners & Alloys Ltd.");

        // --- 8g.3 Single-conversation reads: participant ladder 401/403/404/200.
        const attackerRead = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages?conversationId=th-1", {
            headers: { cookie: attackerCookie() },
          })
        );
        assert.strictEqual(attackerRead.status, 403, "Non-participant sessions cannot read a thread");
        assert.strictEqual((await attackerRead.json()).error.code, "FORBIDDEN");
        const unknownRead = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages?conversationId=conv-does-not-exist", {
            headers: { cookie: ownerCookie() },
          })
        );
        assert.strictEqual(unknownRead.status, 404);
        assert.strictEqual((await unknownRead.json()).error.code, "NOT_FOUND");
        const ownerRead = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages?conversationId=th-1", {
            headers: { cookie: ownerCookie() },
          })
        );
        assert.strictEqual(ownerRead.status, 200);
        const ownerReadJson = await ownerRead.json();
        assert.ok(Array.isArray(ownerReadJson.data) && ownerReadJson.data.length === 3, "Owner reads the thread message history");
        assert.strictEqual(ownerReadJson.data[0].id, "msg-1");

        // Seller-session partner view: the business owner reads its own thread.
        const sellerRead = await messagesRoute8g.GET(
          new NextRequest("http://localhost:3000/api/messages?conversationId=th-4", {
            headers: { cookie: sellerSelfCookie() },
          })
        );
        assert.strictEqual(sellerRead.status, 200, "The supplier side of the thread may read it");
        assert.strictEqual((await sellerRead.json()).data.length, 1);

        // --- 8g.4 ?with= lazy resume keyed (buyer, business, subject).
        const beforeResumeCount = await pgDb.prisma.conversation.count();
        const resumeRes = await messagesRoute8g.GET(
          new NextRequest(
            `http://localhost:3000/api/messages?with=${encodeURIComponent("Southline Engineering")}`,
            { headers: { cookie: ownerCookie() } }
          )
        );
        assert.strictEqual(resumeRes.status, 200);
        const resumeJson = await resumeRes.json();
        const resumedThread = (resumeJson.data as Array<{ id: string; partner: string; item: string; lastMsg: string }>).find(
          (t) => t.partner === "Southline Engineering" && t.item === "Direct Inquiry"
        );
        assert.ok(resumedThread, "No matching (buyer, business, '') thread existed yet — ?with= lazily creates it");
        assert.strictEqual(resumedThread!.lastMsg, "Conversation started");
        const afterResumeCount = await pgDb.prisma.conversation.count();
        assert.strictEqual(afterResumeCount, beforeResumeCount + 1, "The resume thread persists once");
        probeConversationIds.push(resumedThread!.id);
        const resumedRow = await pgDb.prisma.conversation.findUnique({ where: { id: resumedThread!.id } });
        assert.ok(resumedRow, "Resume row exists in conversations");
        assert.strictEqual(resumedRow!.buyerUserId, "usr_buyer_delhi", "Buyer participant = session user id (ADR-007)");
        assert.strictEqual(resumedRow!.sellerBusinessId, "southline-engineering", "Seller participant = business profile id");
        assert.strictEqual(resumedRow!.subject, "", "Generic resume threads key on the empty subject");

        // Repeat resume → reuse, no duplicate row (dedupe at the canonical key).
        await messagesRoute8g.GET(
          new NextRequest(
            `http://localhost:3000/api/messages?with=${encodeURIComponent("Southline Engineering")}`,
            { headers: { cookie: ownerCookie() } }
          )
        );
        assert.strictEqual(await pgDb.prisma.conversation.count(), afterResumeCount, "Repeat ?with= never duplicates the thread");

        // Unresolvable partner names create nothing (no fabricated FKs).
        const noPartnerBoard = await messagesRoute8g.GET(
          new NextRequest(`http://localhost:3000/api/messages?with=${encodeURIComponent("Nonexistent Industries Ultd")}`, {
            headers: { cookie: ownerCookie() },
          })
        );
        assert.strictEqual(noPartnerBoard.status, 200);
        assert.strictEqual(await pgDb.prisma.conversation.count(), afterResumeCount, "Unknown partner names never create thread rows");

        // --- 8g.5 POST ladder (validation + auth) over the live tables.
        const emptyContent = await messagesRoute8g.POST(
          pgMessageRequest("http://localhost:3000/api/messages", "POST", { content: "   " }, ownerCookie())
        );
        assert.strictEqual(emptyContent.status, 400, "Empty content is a VALIDATION_ERROR");
        assert.strictEqual((await emptyContent.json()).error.code, "VALIDATION_ERROR");

        const anonPost = await messagesRoute8g.POST(
          pgMessageRequest("http://localhost:3000/api/messages", "POST", { content: "hi", conversationId: "th-1" })
        );
        assert.strictEqual(anonPost.status, 401, "Cookie-less postgres POST is the registered-account gate");
        assert.strictEqual((await anonPost.json()).error.code, "UNAUTHORIZED");

        const staleSessionPost = await messagesRoute8g.POST(
          pgMessageRequest("http://localhost:3000/api/messages", "POST", { content: "stale", conversationId: "th-1" }, attackerCookie())
        );
        assert.strictEqual(staleSessionPost.status, 401, "Sessions whose user is gone from the DB cannot bind the sender FK");
        assert.strictEqual((await staleSessionPost.json()).error.code, "UNAUTHORIZED");

        const unknownConvPost = await messagesRoute8g.POST(
          pgMessageRequest("http://localhost:3000/api/messages", "POST", { content: "hi", conversationId: "conv-does-not-exist" }, ownerCookie())
        );
        assert.strictEqual(unknownConvPost.status, 404);
        assert.strictEqual((await unknownConvPost.json()).error.code, "NOT_FOUND");

        const foreignPost = await messagesRoute8g.POST(
          pgMessageRequest("http://localhost:3000/api/messages", "POST", { content: "intrusion attempt", conversationId: "th-1" }, foreignSellerCookie())
        );
        assert.strictEqual(foreignPost.status, 403, "Non-participant sessions cannot post into a thread");
        assert.strictEqual((await foreignPost.json()).error.code, "FORBIDDEN");
        assert.strictEqual(await pgDb.prisma.message.count(), baselineMessageCount, "403 must not insert anything");

        // --- 8g.6 Buyer posts into the seeded th-1: transactional write + SSE fan-out.
        const busSeen8g: MessageStreamEvent[] = [];
        unsubscribe8g = events8g.subscribeToMessageEvents((event) => busSeen8g.push(event));

        const buyerPost = await messagesRoute8g.POST(
          pgMessageRequest(
            "http://localhost:3000/api/messages",
            "POST",
            { conversationId: "th-1", content: "A6 Phase-1.5 DB write probe — dispatch date please?" },
            ownerCookie()
          )
        );
        assert.strictEqual(buyerPost.status, 200, "Participant posts into the thread");
        const buyerPostJson = await buyerPost.json();
        assert.strictEqual(buyerPostJson.data.conversationId, "th-1");
        assert.strictEqual(buyerPostJson.data.senderId, "usr_buyer_delhi", "Sender binds the session user FK");
        assert.strictEqual(buyerPostJson.data.senderName, "Rajiv Sharma", "Buyer display name is the session fullName");
        const probeTh1MessageId: string = buyerPostJson.data.id;
        probeMessageIds.push(probeTh1MessageId);

        const persistedRow = await pgDb.prisma.message.findUnique({ where: { id: probeTh1MessageId } });
        assert.ok(persistedRow, "Message row persisted on the messages table");
        assert.strictEqual(persistedRow!.conversationId, "th-1");
        assert.strictEqual(persistedRow!.content, "A6 Phase-1.5 DB write probe — dispatch date please?");
        assert.strictEqual(persistedRow!.isRead, false, "Fresh messages are unread");
        const th1AfterPost = await pgDb.prisma.conversation.findUnique({ where: { id: "th-1" } });
        assert.strictEqual(th1AfterPost!.lastMessagePreview, "A6 Phase-1.5 DB write probe — dispatch date please?", "Thread preview updated transactionally");

        const th1ProbeEvent = busSeen8g.filter(
          (e) => e.conversationId === "th-1" && e.message.id === probeTh1MessageId
        );
        assert.strictEqual(th1ProbeEvent.length, 1, "DB-backed publishes reach the in-process bus exactly once");
        assert.strictEqual(th1ProbeEvent[0].type, "message.created");
        assert.strictEqual(th1ProbeEvent[0].partner, "Acme Textiles Pvt. Ltd.");
        assert.strictEqual(th1ProbeEvent[0].item, "500 Cotton T-Shirts Plain");

        // Buyer post → supplier side notified on the REAL business mailbox.
        const postNotification = notifications8g.IN_MEMORY_NOTIFICATIONS.find(
          (n) => n.dedupeKey === `message:${probeTh1MessageId}:acme-textiles`
        );
        assert.ok(postNotification, "MESSAGE_NEW notification uses the real biz mailbox key (acme-textiles)");
        assert.strictEqual(postNotification!.recipientId, "acme-textiles");
        assert.strictEqual(postNotification!.recipientKind, "BUSINESS");

        // Seller-session reply through the route: side-resolved + display parity
        const sellerPost = await messagesRoute8g.POST(
          pgMessageRequest(
            "http://localhost:3000/api/messages",
            "POST",
            { conversationId: "th-1", content: "A6 probe reply — dispatch is 5 working days from PO confirmation." },
            foreignSellerCookie() // greenfield ≠ acme → participant gate first
          )
        );
        assert.strictEqual(sellerPost.status, 403, "Foreign sellers cannot reply inside another business's thread");

        // --- 8g.7 Supplier reply direction → buyer mailbox (real usr-* id).
        const supplierReply = notifications8g.notifyNewMessage(
          {
            id: "msg-8g-supplier-reply",
            conversationId: "th-1",
            senderId: "usr_acme-textiles",
            senderName: "Acme Textiles Pvt. Ltd.",
            content: "Dispatch is 5 working days from PO confirmation.",
            createdAt: new Date().toISOString(),
          },
          {
            conversationId: "th-1",
            partner: "Acme Textiles Pvt. Ltd.",
            conversationBuyerId: "usr_buyer_delhi",
            senderSide: "SELLER",
          }
        );
        assert.strictEqual(supplierReply.recipientId, "usr_buyer_delhi", "Supplier replies resolve the thread's real buyer id");
        probeNotificationIds.push(supplierReply.id);

        // Duplicate replay of the same event → exactly one notification row.
        notifications8g.notifyNewMessage(
          {
            id: "msg-8g-supplier-reply",
            conversationId: "th-1",
            senderId: "usr_acme-textiles",
            senderName: "Acme Textiles Pvt. Ltd.",
            content: "Dispatch is 5 working days from PO confirmation.",
            createdAt: new Date().toISOString(),
          },
          { conversationId: "th-1", partner: "Acme Textiles Pvt. Ltd.", conversationBuyerId: "usr_buyer_delhi", senderSide: "SELLER" }
        );
        assert.strictEqual(
          notifications8g.IN_MEMORY_NOTIFICATIONS.filter((n) => n.dedupeKey === supplierReply.dedupeKey).length,
          1,
          "Duplicate events never duplicate notifications"
        );

        // Settle the fire-and-forget persistence and verify the DB mirror.
        await new Promise((resolve) => setTimeout(resolve, 300));
        for (const record of notifications8g.IN_MEMORY_NOTIFICATIONS.filter(
          (n) =>
            n.dedupeKey === `message:${probeTh1MessageId}:acme-textiles` ||
            n.dedupeKey === "message:msg-8g-supplier-reply:usr_buyer_delhi"
        )) {
          probeNotificationIds.push(record.id);
          const mirrored = await pgDb.prisma.notification.findUnique({ where: { dedupeKey: record.dedupeKey } });
          assert.ok(mirrored, `Notification ${record.dedupeKey} persists to the notifications table`);
          assert.strictEqual(mirrored!.recipientId, record.recipientId);
        }

        // --- 8g.8 Buyer posts into th-4 → Bharat mailbox unread + mark-read.
        const beforeBharatUnread = await pgDb.prisma.notification.count({
          where: { recipientId: "biz-bharat-fasteners", read: false },
        });
        const sellerThreadPost = await messagesRoute8g.POST(
          pgMessageRequest(
            "http://localhost:3000/api/messages",
            "POST",
            { conversationId: "th-4", content: "A6 probe — quoting followup for the bolts RFQ" },
            ownerCookie()
          )
        );
        assert.strictEqual(sellerThreadPost.status, 200);
        const sellerThreadPostJson = await sellerThreadPost.json();
        probeMessageIds.push(sellerThreadPostJson.data.id);
        // The mirror persists fire-and-forget — poll briefly instead of
        // reading the count on the first tick (race that made this battery
        // flaky between runs).
        let bharatUnreadAfter = 0;
        for (let attempt = 0; attempt < 20; attempt += 1) {
          bharatUnreadAfter = await pgDb.prisma.notification.count({
            where: { recipientId: "biz-bharat-fasteners", read: false },
          });
          if (bharatUnreadAfter >= beforeBharatUnread + 1) break;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        assert.ok(
          bharatUnreadAfter >= beforeBharatUnread + 1,
          "MESSAGE_NEW persisted unread for the supplier business mailbox"
        );

        const sellerFeed8g = await notificationsRoute8g.GET(
          pgMessageRequest("http://localhost:3000/api/notifications", "GET", undefined, sellerSelfCookie())
        );
        const sellerFeed8gJson = await sellerFeed8g.json();
        assert.strictEqual(sellerFeed8gJson.success, true);
        assert.ok(sellerFeed8gJson.data.unread >= 1, "The supplier session's unread badge reflects the business mailbox");
        const sellerMarkRead = await notificationsRoute8g.PATCH(
          pgMessageRequest("http://localhost:3000/api/notifications", "PATCH", {}, sellerSelfCookie())
        );
        const sellerMarkReadJson = await sellerMarkRead.json();
        assert.strictEqual(sellerMarkReadJson.success, true);
        assert.strictEqual(sellerMarkReadJson.data.unread, 0, "Mark-all-read zeroes the DB unread count");
        const unreadDbAfter = await pgDb.prisma.notification.count({
          where: { recipientId: "biz-bharat-fasteners", read: false },
        });
        assert.strictEqual(unreadDbAfter, 0, "Read-state persists on notifications rows");

        const buyerFeed8g = await notificationsRoute8g.GET(
          pgMessageRequest("http://localhost:3000/api/notifications", "GET", undefined, ownerCookie())
        );
        const buyerFeed8gJson = await buyerFeed8g.json();
        assert.ok(
          (buyerFeed8gJson.data.notifications as Array<{ id: string }>).some((n) => n.id === supplierReply.id),
          "Buyer feed lists the mirrored supplier reply notification"
        );
        assert.ok((buyerFeed8gJson.data.unread as number) >= 1, "Buyer unread counts the reply");

        // Lazy-thread POST path: unknown id + partner resumes the '' row and sends.
        const lazyPost = await messagesRoute8g.POST(
          pgMessageRequest(
            "http://localhost:3000/api/messages",
            "POST",
            {
              conversationId: "conv-does-not-exist",
              partner: "Southline Engineering",
              item: "Direct Inquiry",
              content: "A6 lazy-thread probe — do you offer motor installation?",
            },
            ownerCookie()
          )
        );
        assert.strictEqual(lazyPost.status, 200, "Unknown id + resolvable partner resumes/find-or-creates");
        const lazyPostJson = await lazyPost.json();
        assert.strictEqual(lazyPostJson.data.conversationId, resumedThread!.id, "The lazy send lands in the canonical '' thread");
        const lazyRow = await pgDb.prisma.message.findUnique({ where: { id: lazyPostJson.data.id } });
        assert.ok(lazyRow, "Lazy-thread message persisted");
        assert.strictEqual(lazyRow!.senderName, "Rajiv Sharma");
        probeMessageIds.push(lazyRow!.id);
        assert.strictEqual(
          await pgDb.prisma.conversation.count(),
          afterResumeCount,
          "Lazy sends never fork extra threads — the canonical key converges"
        );
      } finally {
        // Probe cleanup: probe messages (explicit ids + floor net in the
        // seeded threads), the probe conversations, mirrored notification
        // rows (explicit ids + dedupe-key prefixes), then the in-memory
        // mirror restore + adapter restore — identical posture 8f.
        try {
          for (const messageId of probeMessageIds) {
            await pgDb.prisma.message.deleteMany({ where: { id: messageId } });
            // Every message probe mirrors a MESSAGE_NEW notification keyed
            // `message:<messageId>:<recipient>` — purge its whole prefix so
            // partner/supplier-side mirrors are never missed.
            await pgDb.prisma.notification.deleteMany({
              where: { dedupeKey: { startsWith: `message:${messageId}:` } },
            });
          }
          // Crash-resilient floor net: seed-thread messages newer than the
          // battery start are probe rows by construction (crashes mid-battery
          // previously skipped the explicit id push and left rows behind).
          await pgDb.prisma.message.deleteMany({
            where: { createdAt: { gt: probeFloor8g }, conversationId: { in: ["th-1", "th-2", "th-3", "th-4"] } },
          });
          // ...and their mirrored MESSAGE_NEW rows (id collection cannot run
          // when a mid-battery crash skips `probeMessageIds.push`).
          await pgDb.prisma.notification.deleteMany({
            where: { dedupeKey: { startsWith: "message:" }, createdAt: { gt: probeFloor8g } },
          });
          // The in-memory supplier-reply probe mirrors under a fixed key.
          await pgDb.prisma.notification.deleteMany({
            where: { dedupeKey: { startsWith: "message:msg-8g-supplier-reply:" } },
          });
          if (th1Before) {
            await pgDb.prisma.conversation.update({
              where: { id: "th-1" },
              data: { lastMessagePreview: th1Before.lastMessagePreview, lastMessageAt: th1Before.lastMessageAt },
            });
          }
          if (th4Before) {
            await pgDb.prisma.conversation.update({
              where: { id: "th-4" },
              data: { lastMessagePreview: th4Before.lastMessagePreview, lastMessageAt: th4Before.lastMessageAt },
            });
          }
          for (const conversationId of probeConversationIds) {
            await pgDb.prisma.message.deleteMany({ where: { conversationId } });
            await pgDb.prisma.conversation.deleteMany({ where: { id: conversationId } });
          }
          for (const notificationId of probeNotificationIds) {
            await pgDb.prisma.notification.deleteMany({ where: { id: notificationId } });
          }
        } catch (sweepErr) {
          console.warn("[TEST 8g] Probe sweep encountered a DB error:", sweepErr);
        }
        try {
          const sweptConversationCount = await pgDb.prisma.conversation.count();
          const sweptMessageCount = await pgDb.prisma.message.count();
          const sweptNotificationCount = await pgDb.prisma.notification.count();
          if (sweptConversationCount !== baselineConversationCount) {
            const leftovers = await pgDb.prisma.conversation.findMany({
              select: { id: true, subject: true, sellerBusinessId: true, lastMessagePreview: true },
            });
            console.warn("[TEST 8g] WARNING: conversation sweep did not restore seed counts:", sweptConversationCount, "!=", baselineConversationCount, JSON.stringify(leftovers.slice(0, 10)));
          }
          if (sweptMessageCount !== baselineMessageCount) {
            const leftovers = await pgDb.prisma.message.findMany({
              select: { id: true, conversationId: true, senderName: true, content: true },
            });
            console.warn("[TEST 8g] WARNING: message sweep did not restore seed counts:", sweptMessageCount, "!=", baselineMessageCount, JSON.stringify(leftovers.slice(0, 10)));
          }
          if (sweptNotificationCount !== baselineNotificationCount) {
            const leftovers = await pgDb.prisma.notification.findMany({ select: { dedupeKey: true, recipientId: true } });
            console.warn("[TEST 8g] WARNING: notification sweep did not restore seed counts:", sweptNotificationCount, "!=", baselineNotificationCount, JSON.stringify(leftovers.slice(0, 10)));
          }
        } catch (countErr) {
          console.warn("[TEST 8g] Probe count verification failed:", countErr);
        }
        try {
          unsubscribe8g?.();
        } catch {
          // listener already detached
        }
        notifications8g.IN_MEMORY_NOTIFICATIONS.length = 0;
        notifications8g.IN_MEMORY_NOTIFICATIONS.push(...mirrorNotifications8g);
        if (adapterBefore8g === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
        else RUNTIME_ENV.DATA_ADAPTER = adapterBefore8g;
      }
    }
  }

  // 8h. [D4 — A3 posture battery] OTP production posture + post-verify user
  // registration (docs/DECISIONS.md ADR-009). Part (a) proves the typed 503
  // SMS_PROVIDER_NOT_CONFIGURED posture (production + no gateway, including
  // the refused OTP_TEST_MODE auto-enable) with ZERO deliverable-less codes
  // minted. Part (c) drives the REAL send → verify endpoints in the postgres
  // posture (real minted cookie via the server's session secret path, per the
  // A5 live-smoke rule — no hand-forged primary-session probes), asserts the
  // `users` row exists + FK-resolvable, posts an RFQ with that upserted user,
  // re-verifies idempotency, and sweeps every probe row (incl. the user row)
  // so the database returns to seed state. Part (d) pins the canonical 401
  // for stale (user-row-deleted) sessions on rfq + messages. Skips cleanly
  // when PostgreSQL is unreachable, like 8f/8g.
  console.log("[TEST 8h] Testing D4 auth posture: OTP production contract + verify upsert (ADR-009)...");
  {
    const otpSendRoute8h = await import("../../src/app/api/auth/otp/send/route");
    const otpVerifyRoute8h = await import("../../src/app/api/auth/otp/verify/route");
    const otpModule8h = await import("../../src/lib/auth/otp");

    function authJsonRequest(url: string, body: unknown, cookie?: string) {
      return new NextRequest(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      });
    }

    /** Local JSON-route request helper (the 8f/8g helpers are block-scoped). */
    function dtoRequest8h(url: string, method: string, body?: unknown, cookie?: string) {
      return new NextRequest(url, {
        method,
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }

    // Probe identity — deliberately outside every seeded user's phone range.
    const PROBE_PHONE_DIGITS_8H = "5555557010";
    const PROBE_USER_ID_8H = "usr_5555557010";
    const PROBE_PHONE_8H = "+91" + PROBE_PHONE_DIGITS_8H;

    const nodeEnvBefore8h = RUNTIME_ENV.NODE_ENV;
    const adapterBefore8h = RUNTIME_ENV.DATA_ADAPTER;
    const smsProviderBefore8h = RUNTIME_ENV.SMS_PROVIDER;
    const smsKeyBefore8h = RUNTIME_ENV.SMS_API_KEY;
    const otpTestModeBefore8h = RUNTIME_ENV.OTP_TEST_MODE;

    let pgReachable8h = false;
    try {
      await pgDb.prisma.$queryRaw`SELECT 1`;
      pgReachable8h = true;
    } catch (dbErr) {
      console.warn(
        "[TEST 8h] Part (c)/(d) SKIPPED — PostgreSQL unreachable in this environment:",
        String(dbErr).slice(0, 120)
      );
    }

    try {
      // ---------- (a) Production + NO provider → typed 503, no mint ----------
      RUNTIME_ENV.NODE_ENV = "production";
      RUNTIME_ENV.SMS_PROVIDER = "mock"; // explicit "do not attempt paid sends yet"
      RUNTIME_ENV.SMS_API_KEY = "";
      RUNTIME_ENV.DATA_ADAPTER = "postgres";

      const prodMode8h = otpModule8h.resolveOtpTransportMode();
      assert.strictEqual(prodMode8h, "refused", "Production + no gateway must resolve the refused transport");

      const prodSend8h = await otpSendRoute8h.POST(
        authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: PROBE_PHONE_DIGITS_8H })
      );
      assert.strictEqual(prodSend8h.status, 503, "Production OTP send without a provider must fail closed 503");
      const prodSendJson8h = await prodSend8h.json();
      assert.strictEqual(prodSendJson8h.success, false);
      assert.strictEqual(prodSendJson8h.error.code, "SMS_PROVIDER_NOT_CONFIGURED", "Typed posture error must be surfaced");
      assert.strictEqual(prodSendJson8h.data?.testOtp, undefined, "No testOtp may ever leave the production posture");
      assert.ok(
        !("testOtp" in (prodSendJson8h.data ?? {})),
        "Production payload must not carry the testOtp field"
      );

      // Deliverable-less guard: the refused send must NOT mint a code.
      otpModule8h.clearOtpCache();
      const ghostVerify8h = await verifyOtpCode(PROBE_PHONE_DIGITS_8H, "123456");
      assert.strictEqual(ghostVerify8h, false, "A refused production send must not leave a verifiable code behind");

      // Dev/staging lever: OTP_TEST_MODE=true is REFUSED in production+postgres.
      RUNTIME_ENV.OTP_TEST_MODE = "true";
      assert.strictEqual(
        otpModule8h.resolveOtpTransportMode(),
        "refused",
        "OTP_TEST_MODE must never auto-enable against the live postgres posture in production"
      );
      const leverRefused8h = await otpSendRoute8h.POST(
        authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: PROBE_PHONE_DIGITS_8H })
      );
      assert.strictEqual(leverRefused8h.status, 503, "The refused lever keeps the typed 503");
      assert.strictEqual((await leverRefused8h.json()).error.code, "SMS_PROVIDER_NOT_CONFIGURED");

      // ...but the lever is HONORED in production while the offline
      // local-fallback adapter is active (staging/bundle deployments).
      RUNTIME_ENV.DATA_ADAPTER = "local-fallback";
      assert.strictEqual(
        otpModule8h.resolveOtpTransportMode(),
        "test",
        "OTP_TEST_MODE=true stays honored while the offline local-fallback posture is active"
      );
      const leverTest8h = await otpSendRoute8h.POST(
        authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: PROBE_PHONE_DIGITS_8H })
      );
      assert.strictEqual(leverTest8h.status, 200);
      assert.strictEqual(
        (await leverTest8h.json()).data.testOtp,
        "123456",
        "The honored dev/staging lever keeps the deterministic mock code"
      );

      // Configured provider flips the production transport to "live" (the
      // Phase-2 adapter chain still refuses unimplemented gateways — the
      // notification battery (10h) pins that path downstream). The dev-only
      // lever must be retired first: production + postgres refuses it.
      delete RUNTIME_ENV.OTP_TEST_MODE;
      RUNTIME_ENV.SMS_PROVIDER = "fast2sms";
      RUNTIME_ENV.SMS_API_KEY = "d4-probe-credential";
      assert.strictEqual(
        otpModule8h.resolveOtpTransportMode(),
        "live",
        "A configured gateway + key resolves the live transport in production"
      );

      // ---------- (c) Postgres verify → user registration + RFQ POST --------
      if (pgReachable8h) {
        // NODE_ENV back to the ambient (dev) posture — the mint battery below
        // must exercise the REAL dev/staging send + verify endpoints.
        if (nodeEnvBefore8h === undefined) delete RUNTIME_ENV.NODE_ENV;
        else RUNTIME_ENV.NODE_ENV = nodeEnvBefore8h;
        RUNTIME_ENV.DATA_ADAPTER = "postgres";
        RUNTIME_ENV.SMS_PROVIDER = smsProviderBefore8h;
        RUNTIME_ENV.SMS_API_KEY = smsKeyBefore8h;

        // RFQ baseline captured inside this battery's own scope.
        const baselineRfqCount8h = await pgDb.prisma.buyRequirement.count();

        // Care-taking: guarantee a clean run floor for the probe identity.
        await pgDb.prisma.user.deleteMany({
          where: { id: PROBE_USER_ID_8H },
        });
        await pgDb.prisma.user.deleteMany({
          where: { phoneNumber: PROBE_PHONE_8H },
        });

        const baselineUserCount8h = await pgDb.prisma.user.count();

        const devSend8h = await otpSendRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: "+91 " + PROBE_PHONE_DIGITS_8H })
        );
        assert.strictEqual(devSend8h.status, 200, "Dev-posture send succeeds");
        const devSendJson8h = await devSend8h.json();
        assert.strictEqual(devSendJson8h.data.testOtp, "123456", "Dev/staging send confirms the mock code");

        const verifyRes8h = await otpVerifyRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/verify", {
            phoneNumber: PROBE_PHONE_DIGITS_8H,
            otp: devSendJson8h.data.testOtp,
            fullName: "D4 Insert Probe",
          })
        );
        assert.strictEqual(verifyRes8h.status, 200, "Verify must mint the session");
        const verifyJson8h = await verifyRes8h.json();
        assert.strictEqual(verifyJson8h.data.user.id, PROBE_USER_ID_8H, "Session id derives from the sanitized phone");
        assert.strictEqual(verifyJson8h.data.user.role, "BUYER", "New accounts begin as buyers");
        assert.strictEqual(verifyJson8h.data.user.fullName, "D4 Insert Probe", "The login request fullName is honored at creation");

        // Real minted cookie pulled from the verify response (no hand-forging).
        const setCookie8h = verifyRes8h.headers.get("set-cookie") || "";
        const moToken8h = setCookie8h.split(";").find((part) => part.trim().startsWith("mo_session="))?.split("=").slice(1).join("=");
        assert.ok(moToken8h, "Verify must set the mo_session cookie");
        const probeCookie8h = `mo_session=${moToken8h}`;
        const probeSession8h = verifySessionToken(moToken8h);
        assert.ok(probeSession8h, "The minted cookie verifies under the runtime secret");

        // The callers table now holds the registered row (FK authority).
        const probeUserRow8h = await pgDb.prisma.user.findUnique({ where: { id: PROBE_USER_ID_8H } });
        assert.ok(probeUserRow8h, "Postgres verify must upsert the user row");
        assert.strictEqual(probeUserRow8h!.phoneNumber, PROBE_PHONE_8H);
        assert.strictEqual(probeUserRow8h!.phoneVerified, true);
        assert.strictEqual(probeUserRow8h!.fullName, "D4 Insert Probe");
        assert.strictEqual(probeUserRow8h!.role, "BUYER");
        assert.strictEqual(await pgDb.prisma.user.count(), baselineUserCount8h + 1, "Exactly one user row created");

        // RFQ POST rides the upserted identity — buyerId FK resolves.
        const rfqRoute8h = await import("../../src/app/api/rfq/route");
        const probeRfqRes8h = await rfqRoute8h.POST(
          dtoRequest8h("http://localhost:3000/api/rfq", "POST", {
            title: "D4 probe — 6 ton hydraulic press for Ludhiana workshop",
            categorySlug: "industrial-machinery-tools",
            categoryName: "Industrial Machinery & Tools",
            description: "ADR-009 verify-upsert identity probe RFQ.",
            quantity: 6,
            unit: "units",
            deliveryPincode: "141003",
            deliveryCity: "Ludhiana",
            deliveryState: "Punjab",
          }, probeCookie8h)
        );
        assert.strictEqual(probeRfqRes8h.status, 200, "RFQ POST must accept the freshly upserted session (no FK 500)");
        const probeRfq8h = (await probeRfqRes8h.json()).data as BuyRequirementItem;
        assert.strictEqual(probeRfq8h.buyerId, PROBE_USER_ID_8H, "The created row attributes the upserted user");
        const probeRfqRow8h = await pgDb.prisma.buyRequirement.findUnique({ where: { id: probeRfq8h.id } });
        assert.ok(probeRfqRow8h, "RFQ row must exist with the FK-resolvable buyer");

        // Idempotent re-verify: an existing row keeps its semantic id; the
        // already-verified seed-style row is untouched (no updatedAt churn).
        const updatedAtBefore8h = probeUserRow8h!.updatedAt;
        const probeSendAgain8h = await otpSendRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: PROBE_PHONE_DIGITS_8H })
        );
        assert.strictEqual((await probeSendAgain8h.json()).data.testOtp, "123456");
        const reVerifyRes8h = await otpVerifyRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/verify", {
            phoneNumber: PROBE_PHONE_DIGITS_8H,
            otp: "123456",
            fullName: "D4 Insert Probe Renamed",
          })
        );
        assert.strictEqual(reVerifyRes8h.status, 200);
        const reVerifyJson8h = await reVerifyRes8h.json();
        assert.strictEqual(reVerifyJson8h.data.user.id, PROBE_USER_ID_8H, "Re-login resolves the SAME canonical row");
        assert.strictEqual(reVerifyJson8h.data.user.fullName, "D4 Insert Probe", "Login requests never clobber a curated display name");
        const reProbeRow8h = await pgDb.prisma.user.findUnique({ where: { id: PROBE_USER_ID_8H } });
        assert.strictEqual(await pgDb.prisma.user.count(), baselineUserCount8h + 1, "Re-verify must not create a second row");
        assert.strictEqual(
          reProbeRow8h!.updatedAt?.valueOf(),
          updatedAtBefore8h.valueOf(),
          "Retention re-verify on an already-verified row must be a true no-op (updatedAt unchanged)"
        );

        // Canonical-row re-login: a seed phone maps to ITS OWN semantic id.
        const seedPhone8h = await pgDb.prisma.user.findUnique({ where: { id: "usr_buyer_delhi" } });
        assert.ok(seedPhone8h);
        const seedDigits8h = seedPhone8h!.phoneNumber.replace(/\D/g, "").slice(-10);
        await otpSendRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/send", { phoneNumber: seedDigits8h })
        );
        const seedVerifyRes8h = await otpVerifyRoute8h.POST(
          authJsonRequest("http://localhost:3000/api/auth/otp/verify", {
            phoneNumber: seedDigits8h,
            otp: "123456",
          })
        );
        assert.strictEqual(seedVerifyRes8h.status, 200);
        const seedVerifyJson8h = await seedVerifyRes8h.json();
        assert.strictEqual(
          seedVerifyJson8h.data.user.id,
          "usr_buyer_delhi",
          "A seed user logging in on their phone keeps their semantic id (FK-safe re-login)"
        );
        assert.strictEqual(seedVerifyJson8h.data.user.role, "BUYER", "The session derives the role from the DB row");
        assert.strictEqual(
          await pgDb.prisma.user.count(),
          baselineUserCount8h + 1,
          "Seed re-login creates no new row"
        );

        // ---------- (d) Stale sessions: canonical clean 401s ------------------
        // A signed cookie whose user row is gone must NOT produce FK 500s.
        const staleCookie8h = attackerCookie(); // usr_attacker_mumbai — no users row
        const staleRfq8h = await rfqRoute8h.POST(
          dtoRequest8h("http://localhost:3000/api/rfq", "POST", {
            title: "D4 stale session probe",
            description: "Deleted-user cookie cannot bind the buyer FK",
            quantity: 1,
            unit: "units",
            deliveryPincode: "110001",
          }, staleCookie8h)
        );
        assert.strictEqual(staleRfq8h.status, 401, "Stale RFQ session must 401, not FK-500");
        assert.strictEqual((await staleRfq8h.json()).error.message, "Session user no longer exists");

        const messagesRoute8h = await import("../../src/app/api/messages/route");
        const staleMessage8h = await messagesRoute8h.POST(
          dtoRequest8h("http://localhost:3000/api/messages", "POST", { content: "stale", conversationId: "th-1" }, staleCookie8h)
        );
        assert.strictEqual(staleMessage8h.status, 401, "Stale messaging session keeps the canonical 401");
        assert.strictEqual((await staleMessage8h.json()).error.message, "Session user no longer exists");

        // Probe sweep: RFQ + mirrored notifications first (children), then the
        // probe user row — the database returns to seed state. Count guards
        // warn (never mask an earlier assertion failure).
        try {
          await pgDb.prisma.quotation.deleteMany({ where: { requirementId: probeRfq8h.id } });
          await pgDb.prisma.buyRequirement.deleteMany({ where: { id: probeRfq8h.id } });
          await pgDb.prisma.notification.deleteMany({
            where: { OR: [
              { dedupeKey: { startsWith: `rfq-match:${probeRfq8h.id}:` } },
              { meta: { path: ["rfqId"], equals: probeRfq8h.id } },
            ] },
          });
          await pgDb.prisma.user.deleteMany({ where: { id: PROBE_USER_ID_8H } });
          await pgDb.prisma.user.deleteMany({ where: { phoneNumber: PROBE_PHONE_8H } });
        } catch (sweepErr8h) {
          console.warn("[TEST 8h] Probe sweep encountered a DB error:", sweepErr8h);
        }
        try {
          const sweptUserCount8h = await pgDb.prisma.user.count();
          const sweptRfqCount8h = await pgDb.prisma.buyRequirement.count();
          if (sweptUserCount8h !== baselineUserCount8h) {
            console.warn("[TEST 8h] WARNING: user probe sweep did not restore seed counts:", sweptUserCount8h, "!=", baselineUserCount8h);
          }
          if (sweptRfqCount8h !== baselineRfqCount8h) {
            console.warn("[TEST 8h] WARNING: RFQ probe sweep did not restore seed counts:", sweptRfqCount8h, "!=", baselineRfqCount8h);
          }
        } catch (countErr8h) {
          console.warn("[TEST 8h] Probe count verification failed:", countErr8h);
        }
      }
    } finally {
      restoreNodeEnv(nodeEnvBefore8h);
      otpModule8h.clearOtpCache();
      if (adapterBefore8h === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
      else RUNTIME_ENV.DATA_ADAPTER = adapterBefore8h;
      if (smsProviderBefore8h === undefined) delete RUNTIME_ENV.SMS_PROVIDER;
      else RUNTIME_ENV.SMS_PROVIDER = smsProviderBefore8h;
      if (smsKeyBefore8h === undefined) delete RUNTIME_ENV.SMS_API_KEY;
      else RUNTIME_ENV.SMS_API_KEY = smsKeyBefore8h;
      if (otpTestModeBefore8h === undefined) delete RUNTIME_ENV.OTP_TEST_MODE;
      else RUNTIME_ENV.OTP_TEST_MODE = otpTestModeBefore8h;
    }
  }

  // 8. Test A7 Admin Moderation, Verification & Audit Logs
  console.log("[TEST 9/9] Testing A7 Admin Verification & Audit Logging...");
  const { ADMIN_VERIFICATIONS, ADMIN_AUDIT_LOGS } = await import("../../src/data/adminStore");
  assert.ok(ADMIN_VERIFICATIONS.length >= 3, "Admin verification applications must exist");
  assert.ok(ADMIN_AUDIT_LOGS.length >= 4, "Admin audit trail logs must exist");
  const verifiedApp = ADMIN_VERIFICATIONS.find((a) => a.status === "VERIFIED");
  assert.ok(verifiedApp, "At least one verified application should exist in seed");

  // ============ Phase 5 / Agent A6: Real-Time Messaging & Notification Triggers ============
  console.log("[TEST 10/10] Testing Phase 5 Notification Triggers, Delivery Log, Preferences & SSE Contract...");

  // Fresh import surface for the A6 engine + its REST/HTTP contracts.
  const notificationsModule = await import("../../src/modules/messaging/notifications");
  const notificationsRoute = await import("../../src/app/api/notifications/route");
  const rfqRoute = await import("../../src/app/api/rfq/route");
  const messagesRoute = await import("../../src/app/api/messages/route");
  const eventsModule = await import("../../src/modules/messaging/events");
  const smsModule = await import("../../src/lib/sms");

  const notificationSeedsSnapshot = structuredClone(notificationsModule.IN_MEMORY_NOTIFICATIONS);
  const storeMutationSnapshot = snapshotStores();

  // [A5 Phase-1.5]: this battery exercises the in-memory demo stores /
  // notification log directly. Pin DATA_ADAPTER=local-fallback (the same
  // pattern as the 6c-6g quotation battery) so the RFQ/quote POSTs below keep
  // hitting the demo stores (byte-identical) instead of writing probe rows
  // into the live PostgreSQL tables after the write cutover.
  const adapterBeforeA6 = RUNTIME_ENV.DATA_ADAPTER;
  RUNTIME_ENV.DATA_ADAPTER = "local-fallback";

  try {
    notificationsModule.IN_MEMORY_NOTIFICATIONS.length = 0;
    smsModule.clearSmsDispatchLog();

    function jsonRequest(url: string, method: string, body?: unknown, cookie?: string) {
      return new NextRequest(url, {
        method,
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }

    // --- 10a. RFQ created → category-matched seller businesses notified ---
    const rfqPost = await rfqRoute.POST(
      jsonRequest(
        "http://localhost:3000/api/rfq",
        "POST",
        {
          title: "A6 probe — need box shipper compressors",
          categorySlug: "industrial-machinery-tools",
          categoryName: "Industrial Machinery & Tools",
          description: "Notification fan-out probe from the QA suite.",
          quantity: 40,
          unit: "units",
          deliveryPincode: "560001",
          deliveryCity: "Bengaluru",
          deliveryState: "Karnataka",
        },
        ownerCookie()
      )
    );
    assert.strictEqual(rfqPost.status, 200, "RFQ POST must succeed");
    const rfqData = await rfqPost.json();
    const rfqId: string = rfqData.data.id;

    const rfqMatches = notificationsModule.IN_MEMORY_NOTIFICATIONS.filter(
      (n) => n.eventType === "RFQ_MATCH" && n.meta.rfqId === rfqId
    );
    assert.strictEqual(rfqMatches.length, 2, "Both category-matched seller businesses must be notified");
    assert.deepStrictEqual(
      rfqMatches.map((n) => n.recipientId).sort(),
      ["biz-bharat-fasteners", "biz-deccan-paper"],
      "Category match must resolve to the seller businesses whose listings cover the RFQ category"
    );
    for (const match of rfqMatches) {
      assert.strictEqual(match.recipientKind, "BUSINESS");
      assert.strictEqual(match.title, "New buy requirement matches your catalog", "RFQ trigger copy must match");
      assert.strictEqual(match.read, false, "Fresh notifications start unread");
      assert.ok(match.dedupeKey === `rfq-match:${rfqId}:${match.recipientId}`, "Dedupe key is stable per business");
      assert.ok(match.channels.includes("IN_APP"), "In-app channel always recorded");
      assert.ok(match.delivery.some((d) => d.channel === "IN_APP" && d.status === "recorded"));
    }

    // --- 10b. Duplicate event → exactly one notification (idempotency) ---
    const beforeDuplicate = notificationsModule.IN_MEMORY_NOTIFICATIONS.length;
    const duplicateRfqCall = notificationsModule.enqueueNotification({
      dedupeKey: `rfq-match:${rfqId}:biz-bharat-fasteners`,
      eventType: "RFQ_MATCH",
      recipientId: "biz-bharat-fasteners",
      recipientKind: "BUSINESS",
      title: "New buy requirement matches your catalog",
      body: "Duplicate replay probe",
    });
    assert.strictEqual(
      notificationsModule.IN_MEMORY_NOTIFICATIONS.length,
      beforeDuplicate,
      "A duplicate event must not create a second notification row"
    );
    assert.strictEqual(
      duplicateRfqCall.dedupeKey,
      `rfq-match:${rfqId}:biz-bharat-fasteners`,
      "Duplicate call returns the already-stored record"
    );

    // --- 10c. Quotation submitted → RFQ owner (buyer) notified ---
    const quotePost = await POST(
      jsonRequest(
        "http://localhost:3000/api/quotations",
        "POST",
        {
          requirementId: "rfq-101",
          sellerBusinessName: "A6 Probe Supply Co.",
          quoteAmount: 50000,
          gstRate: 12,
          terms: "A6 quote probe terms",
        },
        ownerCookie()
      )
    );
    assert.strictEqual(quotePost.status, 200, "Quotation POST must succeed");
    const quoteData = await quotePost.json();
    const quoteId: string = quoteData.data.id;

    const received = notificationsModule.IN_MEMORY_NOTIFICATIONS.find(
      (n) => n.dedupeKey === `quotation-received:${quoteId}`
    );
    assert.ok(received, "Quote submission must enqueue a buyer alert");
    assert.strictEqual(received.recipientId, "usr_buyer_delhi", "The RFQ owner buyer is the recipient");
    assert.strictEqual(received.eventType, "QUOTATION_RECEIVED");
    assert.strictEqual(received.title, "New quotation received");
    assert.ok(received.body.includes("A6 Probe Supply Co."), "Buyer alert must name the bidding supplier");
    assert.ok(received.body.includes("₹56,000"), "Buyer alert carries the GST-inclusive invoice total");

    // --- 10d. Quotation decisions → seller business notified (reject + accept) ---
    await new Promise((resolve) => setTimeout(resolve, 5));
    const secondQuote = await POST(
      jsonRequest(
        "http://localhost:3000/api/quotations",
        "POST",
        {
          requirementId: "rfq-101",
          sellerBusinessName: "A6 Probe Rejectee Ltd.",
          quoteAmount: 41000,
          gstRate: 18,
          terms: "A6 rejection probe terms",
        },
        ownerCookie()
      )
    );
    assert.strictEqual(secondQuote.status, 200);
    const rejectedQuoteId: string = (await secondQuote.json()).data.id;

    const rejectCall = await PATCH(
      patchRequest({ quotationId: rejectedQuoteId, status: "REJECTED" }, ownerCookie())
    );
    assert.strictEqual(rejectCall.status, 200, "Owner reject must succeed for the decision trigger test");
    const rejectedDecision = notificationsModule.IN_MEMORY_NOTIFICATIONS.find(
      (n) => n.dedupeKey === `quotation-decision:${rejectedQuoteId}:rejected`
    );
    assert.ok(rejectedDecision, "REJECTED decision must notify the losing seller business");
    assert.strictEqual(rejectedDecision.title, "Quotation decision update");

    const acceptCall = await PATCH(
      patchRequest({ quotationId: "quo-201", status: "ACCEPTED" }, ownerCookie())
    );
    assert.strictEqual(acceptCall.status, 200, "Owner accept must succeed for the decision trigger test");
    const acceptedDecision = notificationsModule.IN_MEMORY_NOTIFICATIONS.find(
      (n) => n.dedupeKey === "quotation-decision:quo-201:accepted"
    );
    assert.ok(acceptedDecision, "ACCEPTED decision must notify the winning seller business");
    assert.strictEqual(acceptedDecision.recipientId, "biz-bharat-fasteners");
    assert.strictEqual(acceptedDecision.recipientKind, "BUSINESS");
    assert.strictEqual(acceptedDecision.title, "Your quotation was accepted");
    assert.ok(
      acceptedDecision.channels.includes("SMS") || acceptedDecision.channels.includes("IN_APP"),
      "Decision notifications carry at least the in-app channel"
    );

    // Awarding twice with the same dedupe key (route retried) must not double-up.
    const duplicateRouteDecision = notificationsModule.notifyQuotationDecision(
      IN_MEMORY_QUOTATIONS.find((q) => q.id === "quo-201")!,
      IN_MEMORY_RFQS.find((r) => r.id === "rfq-101")
    );
    assert.strictEqual(duplicateRouteDecision.dedupeKey, "quotation-decision:quo-201:accepted");
    assert.strictEqual(
      notificationsModule.IN_MEMORY_NOTIFICATIONS.filter((n) => n.dedupeKey === "quotation-decision:quo-201:accepted").length,
      1,
      "Route retries of the same decision must not duplicate the seller notification"
    );

    // --- 10e. Direct message → partner notified in BOTH directions ---
    const buyerMessagePost = await messagesRoute.POST(
      jsonRequest(
        "http://localhost:3000/api/messages",
        "POST",
        { conversationId: "th-1", content: "A6 QA probe — partner trigger test" },
        ownerCookie()
      )
    );
    assert.strictEqual(buyerMessagePost.status, 200, "Message POST must succeed");
    const buyerMessageJson = await buyerMessagePost.json();
    const buyerMessageId: string = buyerMessageJson.data.id;
    const partnerAlert = notificationsModule.IN_MEMORY_NOTIFICATIONS.find(
      (n) => n.dedupeKey === `message:${buyerMessageId}:partner:acme textiles pvt. ltd.`
    );
    assert.ok(partnerAlert, "Buyer-sent direct message must notify the supplier partner");
    assert.strictEqual(partnerAlert.recipientId, "partner:acme textiles pvt. ltd.");
    assert.strictEqual(partnerAlert.recipientKind, "PARTNER");
    assert.strictEqual(
      partnerAlert.title,
      `New message from ${buyerMessageJson.data.senderName}`,
      "Partner alert must name the posting buyer"
    );
    assert.ok(partnerAlert.body.includes("A6 QA probe"));

    // Supplier reply direction → buyer mailbox (conversation-linked recipient).
    const supplierReply = notificationsModule.notifyNewMessage(
      {
        id: "msg-a6-supplier-reply",
        conversationId: "th-1",
        senderId: "supplier-acme",
        senderName: "Acme Textiles Pvt. Ltd.",
        content: "Confirming dispatch within 5 working days.",
        createdAt: new Date().toISOString(),
      },
      { conversationId: "th-1", partner: "Acme Textiles Pvt. Ltd." }
    );
    assert.strictEqual(supplierReply.recipientId, "usr_buyer_delhi", "Supplier replies notify the buyer side");
    assert.strictEqual(supplierReply.eventType, "MESSAGE_NEW");
    assert.strictEqual(supplierReply.read, false);

    // --- 10f. GET /api/notifications returns the person's feed + unread count;
    //         PATCH marks read and the unread count drops to zero. ---
    const feedBeforeRead = await notificationsRoute.GET(
      jsonRequest("http://localhost:3000/api/notifications", "GET", undefined, ownerCookie())
    );
    const feedBeforeJson = await feedBeforeRead.json();
    assert.strictEqual(feedBeforeJson.success, true);
    const expectedUnread = feedBeforeJson.data.unread;
    assert.ok(expectedUnread >= 2, "Unread count must include the triggers enqueued above");
    assert.ok(
      feedBeforeJson.data.notifications.some((n: { id: string }) => n.id === supplierReply.id),
      "The feed lists the current person's notifications"
    );
    assert.ok(
      feedBeforeJson.data.notifications.every(
        (n: { recipientId: string }) => n.recipientId === "usr_buyer_delhi"
      ),
      "Feed must be scoped to the resolved session person only"
    );

    const markRead = await notificationsRoute.PATCH(
      jsonRequest("http://localhost:3000/api/notifications", "PATCH", {}, ownerCookie())
    );
    const markReadJson = await markRead.json();
    assert.strictEqual(markReadJson.success, true);
    assert.strictEqual(markReadJson.data.unread, 0, "Mark-all-read must zero the unread count");
    assert.ok(markReadJson.data.marked >= expectedUnread, "Mark-at-least-all-unread messages");
    assert.strictEqual(
      notificationsModule.getUnreadCount("usr_buyer_delhi"),
      0,
      "Store-level unread must drop to zero after marking"
    );

    // --- 10f-bis. Seller sessions read their business mailbox too (RFQ match
    //              + quote decision notifications target biz-* recipients). ---
    const sellerBusinessFeed = await notificationsRoute.GET(
      jsonRequest(
        "http://localhost:3000/api/notifications",
        "GET",
        undefined,
        `mo_session=${createSessionToken({
          id: "usr_seller_bharat",
          phoneNumber: "+919814012345",
          fullName: "Bharat Fasteners Seller",
          role: "SELLER",
          businessId: "biz-bharat-fasteners",
        })}`
      )
    );
    const sellerFeedJson = await sellerBusinessFeed.json();
    assert.ok(
      sellerFeedJson.data.notifications.some(
        (n: { recipientId: string; eventType: string }) =>
          n.recipientId === "biz-bharat-fasteners" && n.eventType === "RFQ_MATCH"
      ),
      "Seller sessions must surface notifications addressed to their business mailbox"
    );
    assert.ok(sellerFeedJson.data.unread >= 1, "Business-matched alerts count toward the seller's unread badge");

    // --- 10g. Preferences/opt-outs + administrator channel gates ---
    notificationsModule.setChannelEnabled("SMS", true);
    notificationsModule.setRecipientPreference("usr_pref_probe", "SMS", false);
    const optedOut = notificationsModule.enqueueNotification({
      dedupeKey: "pref-probe:1",
      eventType: "RFQ_MATCH",
      recipientId: "usr_pref_probe",
      recipientKind: "USER",
      title: "Probe",
      body: "Opt-out probe",
      channels: ["IN_APP", "SMS"],
    });
    assert.deepStrictEqual(
      optedOut.channels,
      ["IN_APP"],
      "Recipient SMS opt-out must suppress the external channel"
    );

    notificationsModule.setChannelEnabled("SMS", false);
    const gated = notificationsModule.enqueueNotification({
      dedupeKey: "pref-probe:2",
      eventType: "RFQ_MATCH",
      recipientId: "usr_pref_probe2",
      recipientKind: "USER",
      title: "Probe",
      body: "Admin gate probe",
      channels: ["IN_APP", "SMS"],
    });
    assert.deepStrictEqual(
      gated.channels,
      ["IN_APP"],
      "Administrator global channel gate must suppress SMS for everyone"
    );
    notificationsModule.setChannelEnabled("SMS", true);

    // --- 10h. SMS adapter: mock/test adapter in dev, refused in production ---
    smsModule.clearSmsDispatchLog();
    const smsProbe = await smsModule.dispatchSms({
      to: "+919811122233",
      body: "A6 adapter probe",
      reference: "unit:probe:1",
      meta: { eventType: "RFQ_MATCH" },
    });
    assert.strictEqual(smsProbe.ok, true);
    assert.strictEqual(smsProbe.mode, "mock", "Development must always run the mock/test adapter");
    assert.strictEqual(smsProbe.queued, true);
    const logAfterProbe = smsModule.getSmsDispatchLog();
    assert.strictEqual(logAfterProbe.length, 1);
    assert.strictEqual(logAfterProbe[0].payload.body, "A6 adapter probe");
    assert.strictEqual(logAfterProbe[0].payload.reference, "unit:probe:1");
    assert.ok(logAfterProbe[0].payload.meta && logAfterProbe[0].payload.meta.eventType === "RFQ_MATCH");

    const previousSmsProvider = process.env.SMS_PROVIDER;
    const nodeEnvBeforeSmsProbe = process.env.NODE_ENV;
    try {
      RUNTIME_ENV.NODE_ENV = "production";
      RUNTIME_ENV.SMS_PROVIDER = "fast2sms"; // gateway name reserved for Phase 2
      const refusedProbe = await smsModule.dispatchSms({ to: "+919811122233", body: "paid probe" });
      assert.strictEqual(refusedProbe.ok, false, "Unimplemented gateway in production must NOT fake a send");
      assert.strictEqual(refusedProbe.mode, "refused");
      assert.strictEqual(refusedProbe.queued, false);
      assert.ok(
        smsModule.getSmsDispatchLog()[smsModule.getSmsDispatchLog().length - 1].result.mode === "refused",
        "Refused sends are logged for monitoring"
      );
    } finally {
      restoreNodeEnv(nodeEnvBeforeSmsProbe);
      if (previousSmsProvider === undefined) {
        delete RUNTIME_ENV.SMS_PROVIDER;
      } else {
        RUNTIME_ENV.SMS_PROVIDER = previousSmsProvider;
      }
    }
    assert.strictEqual(smsModule.resolveSmsAdapter("mock").mode, "mock", "Explicit mock stays mock in any environment");

    // --- 10i. Message event bus contract (SSE transport substrate) ---
    const listenerBase = eventsModule.messageBusListenerCount();
    const busSeen: MessageStreamEvent[] = [];
    const unsubscribe = eventsModule.subscribeToMessageEvents((event) => {
      busSeen.push(event);
    });
    assert.strictEqual(eventsModule.messageBusListenerCount(), listenerBase + 1);
    const delivered = eventsModule.publishMessageEvent({
      type: "message.created",
      conversationId: "th-bus-probe",
      partner: "Bus Probe Supplier",
      item: "Bus Probe",
      message: {
        id: "msg-bus-probe",
        conversationId: "th-bus-probe",
        senderId: "usr_buyer_delhi",
        senderName: "Rajiv Sharma",
        content: "Bus probe",
        createdAt: new Date().toISOString(),
      },
    });
    assert.strictEqual(delivered, listenerBase + 1, "Publish reports deliveries to every subscriber");
    assert.strictEqual(busSeen.length, 1);
    assert.strictEqual(busSeen[0].conversationId, "th-bus-probe");
    unsubscribe();
    assert.strictEqual(eventsModule.messageBusListenerCount(), listenerBase, "Unsubscribe must detach the listener");

    // --- 10j. SSE route contract: text/event-stream, handshake, clean abort ---
    const sseRouteModule = await import("../../src/app/api/messages/stream/route");
    assert.strictEqual(
      (sseRouteModule as { dynamic?: string }).dynamic,
      undefined,
      "Segment config must stay absent: Next 16 cacheComponents forbids export const dynamic = 'force-dynamic'"
    );
    const sseAbort = new AbortController();
    const sseRes = await sseRouteModule.GET(
      new NextRequest("http://localhost:3000/api/messages/stream", {
        headers: { accept: "text/event-stream" },
        signal: sseAbort.signal,
      })
    );
    assert.strictEqual(sseRes.status, 200, "SSE handshake must respond 200");
    assert.ok(
      (sseRes.headers.get("content-type") || "").includes("text/event-stream"),
      "SSE must advertise the event-stream media type"
    );
    assert.strictEqual(sseRes.headers.get("x-accel-buffering"), "no", "Proxy buffering must be disabled");
    const sseReader = (sseRes.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let handshake = "";
    for (let i = 0; i < 6 && !handshake.includes("event: ready"); i += 1) {
      const chunk = await sseReader.read();
      if (chunk.value) handshake += decoder.decode(chunk.value);
    }
    assert.ok(handshake.includes("retry:"), "SSE retry hint must be streamed");
    assert.ok(handshake.includes("event: ready"), "SSE transport must send the connected handshake event");
    sseAbort.abort();
    await sseReader.cancel().catch(() => undefined);
    assert.strictEqual(
      eventsModule.messageBusListenerCount(),
      listenerBase,
      "Aborting the SSE connection must release its bus subscription"
    );
  } finally {
    restoreStores(storeMutationSnapshot);
    notificationsModule.IN_MEMORY_NOTIFICATIONS.length = 0;
    notificationsModule.IN_MEMORY_NOTIFICATIONS.push(...notificationSeedsSnapshot);
    if (adapterBeforeA6 === undefined) delete RUNTIME_ENV.DATA_ADAPTER;
    else RUNTIME_ENV.DATA_ADAPTER = adapterBeforeA6;
  }

  console.log("=== ALL QA & SECURITY TESTS PASSED SUCCESSFULLY! ===");
}

runTestSuite().catch((err) => {
  console.error("Test Suite Failed:", err);
  process.exit(1);
});
