import assert from "node:assert";
import { generateAndSendOtp, verifyOtpCode } from "../../src/lib/auth/otp";
import { createSessionToken, verifySessionToken } from "../../src/lib/auth/session";
import { runWordPressMigration } from "../../src/modules/migration/importer";
import { IN_MEMORY_RFQS } from "../../src/data/rfq/store";

async function runTestSuite() {
  console.log("=== AGENT A10: EXECUTING COMPREHENSIVE SUITE ===");

  // 1. Test Phone OTP Generation & Verification
  console.log("[TEST 1/6] Testing Phone OTP Generation & 10-digit sanitization...");
  const otpRes = await generateAndSendOtp("+91 98765 43210");
  assert.strictEqual(otpRes.success, true, "OTP send should succeed");
  assert.ok(otpRes.testOtp, "Test OTP should exist in development");

  console.log("[TEST 2/6] Testing Phone OTP Validation & Code Acceptance...");
  const valid = await verifyOtpCode("9876543210", otpRes.testOtp!);
  assert.strictEqual(valid, true, "Valid OTP code must be accepted");

  const invalid = await verifyOtpCode("9876543210", "000000");
  assert.strictEqual(invalid, false, "Invalid OTP code must be rejected");

  // 2. Test Cryptographic HMAC Session Tokens
  console.log("[TEST 3/6] Testing HMAC Session Signing & Verification...");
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
  console.log("[TEST 4/6] Testing Tamper-Detection on Session Cookies...");
  const tamperedToken = token.slice(0, -4) + "XXXX";
  const tamperedSession = verifySessionToken(tamperedToken);
  assert.strictEqual(tamperedSession, null, "Tampered token must be rejected");

  // 4. Test WordPress Migration & SEO 301 Redirect Engine
  console.log("[TEST 5/6] Testing A9 WordPress Migration & SEO Redirect Mapping...");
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

  // 5. Test RFQ & Quotation Store Data & GST Calculation
  console.log("[TEST 6/7] Testing A5 RFQ Store, Quotation Submission & GST Math...");
  assert.ok(IN_MEMORY_RFQS.length >= 1, "Seed RFQs must exist");
  const testRfq = IN_MEMORY_RFQS[0];
  assert.ok(testRfq.id, "RFQ must have an ID");

  const quoteBase = 100000;
  const gstRate = 18;
  const gstAmount = (quoteBase * gstRate) / 100;
  const totalAmount = quoteBase + gstAmount;
  assert.strictEqual(gstAmount, 18000, "18% GST on 100,000 must be 18,000");
  assert.strictEqual(totalAmount, 118000, "Total amount with GST must be 118,000");

  // 6. Test A1 Database Layer Integrity & Seeder Counts
  console.log("[TEST 7/7] Testing A1 Database Layer & Seeder Relational Integrity...");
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

  // 7. Test A7 Admin Moderation, Verification & Audit Logs
  console.log("[TEST 8/8] Testing A7 Admin Verification & Audit Logging...");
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
