import assert from "node:assert";
import { NextRequest } from "next/server";
import { generateAndSendOtp, verifyOtpCode } from "../../src/lib/auth/otp";
import { createSessionToken, verifySessionToken } from "../../src/lib/auth/session";
import {
  DEMO_PREVIEW_BUYER_ID,
  maskSellerContact,
  resolveDemoSession,
} from "../../src/lib/auth/demo-session";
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
  snap = snapshotStores();
  try {
    // Validation errors -> 400
    const missingFields = await PATCH(patchRequest({ status: "ACCEPTED" }));
    assert.strictEqual(missingFields.status, 400, "PATCH without quotationId must be 400");
    assert.strictEqual((await missingFields.json()).error.code, "VALIDATION_ERROR");

    const badStatus = await PATCH(patchRequest({ quotationId: "quo-201", status: "PROMOTED" }));
    assert.strictEqual(badStatus.status, 400, "PATCH with a non-decision status must be 400");
    assert.strictEqual((await badStatus.json()).error.code, "VALIDATION_ERROR");

    // Unknown quotation -> 404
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

  // 8. Test A7 Admin Moderation, Verification & Audit Logs
  console.log("[TEST 9/9] Testing A7 Admin Verification & Audit Logging...");
  const { ADMIN_VERIFICATIONS, ADMIN_AUDIT_LOGS } = await import("../../src/data/adminStore");
  assert.ok(ADMIN_VERIFICATIONS.length >= 3, "Admin verification applications must exist");
  assert.ok(ADMIN_AUDIT_LOGS.length >= 4, "Admin audit trail logs must exist");
  const verifiedApp = ADMIN_VERIFICATIONS.find((a) => a.status === "VERIFIED");
  assert.ok(verifiedApp, "At least one verified application should exist in seed");

  console.log("=== ALL QA & SECURITY TESTS PASSED SUCCESSFULLY! ===");
}

runTestSuite().catch((err) => {
  console.error("Test Suite Failed:", err);
  process.exit(1);
});
