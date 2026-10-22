import assert from "node:assert";
import { generateAndSendOtp, verifyOtpCode } from "../../src/lib/auth/otp";
import { createSessionToken, verifySessionToken } from "../../src/lib/auth/session";
import { runWordPressMigration } from "../../src/modules/migration/importer";

async function runTestSuite() {
  console.log("=== AGENT A10: EXECUTING COMPREHENSIVE SUITE ===");

  // 1. Test Phone OTP Generation & Verification
  console.log("[TEST 1/5] Testing Phone OTP Generation & 10-digit sanitization...");
  const otpRes = await generateAndSendOtp("+91 98765 43210");
  assert.strictEqual(otpRes.success, true, "OTP send should succeed");
  assert.ok(otpRes.testOtp, "Test OTP should exist in development");

  console.log("[TEST 2/5] Testing Phone OTP Validation & Code Acceptance...");
  const valid = await verifyOtpCode("9876543210", otpRes.testOtp!);
  assert.strictEqual(valid, true, "Valid OTP code must be accepted");

  const invalid = await verifyOtpCode("9876543210", "000000");
  assert.strictEqual(invalid, false, "Invalid OTP code must be rejected");

  // 2. Test Cryptographic HMAC Session Tokens
  console.log("[TEST 3/5] Testing HMAC Session Signing & Verification...");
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
  console.log("[TEST 4/5] Testing Tamper-Detection on Session Cookies...");
  const tamperedToken = token.slice(0, -4) + "XXXX";
  const tamperedSession = verifySessionToken(tamperedToken);
  assert.strictEqual(tamperedSession, null, "Tampered token must be rejected");

  // 4. Test WordPress Migration & SEO 301 Redirect Engine
  console.log("[TEST 5/5] Testing A9 WordPress Migration & SEO Redirect Mapping...");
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

  console.log("=== ALL QA & SECURITY TESTS PASSED SUCCESSFULLY! ===");
}

runTestSuite().catch((err) => {
  console.error("Test Suite Failed:", err);
  process.exit(1);
});
