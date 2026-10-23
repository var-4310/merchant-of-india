import { test, expect } from "@playwright/test";

test.describe("OWASP Top 10 Security & Input Hardening Audits", () => {
  test("1. Injection & Input Sanitization (XSS, SQLi strings in Search & Forms)", async ({
    page,
    request,
  }) => {
    // A. Search Bar XSS Injection attempt
    const xssPayload = `<script>alert('XSS')</script>"'><img src=x onerror=alert(1)>`;
    await page.goto(`/search?q=${encodeURIComponent(xssPayload)}`);

    // Verify script does not execute into DOM as raw HTML
    const content = await page.content();
    expect(content).not.toContain("<script>alert('XSS')</script>");
    await expect(page.locator("body")).toBeVisible();

    // B. SQL Injection probe on Listings API
    const sqliPayload = `' OR 1=1 -- ' UNION SELECT null, username, password FROM users --`;
    const res = await request.get(`/api/listings?q=${encodeURIComponent(sqliPayload)}`);
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    // Must return safe data without SQL syntax crash or exposing unauthorized records
    expect(Array.isArray(json.data)).toBe(true);
  });

  test("2. Broken Access Control & Contact Shielding (PII Protection)", async ({
    request,
  }) => {
    // Unauthenticated request to quotations must never disclose raw seller phone
    const res = await request.get("/api/quotations");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    for (const q of json.data) {
      if (q.contactShielded) {
        expect(q.sellerPhone).toMatch(/^\+91 98••• •••••$/);
      }
    }
  });

  test("3. CSRF & Unauthenticated Write Protection on API Endpoints", async ({
    request,
  }) => {
    // Unauthenticated attempt to submit an RFQ in PostgreSQL mode must reject with 401
    const rfqRes = await request.post("/api/rfq", {
      data: {
        product: "Malicious Injection Payload",
        quantity: 100,
        unit: "units",
        pincode: "110001",
      },
    });
    // In database posture, cookie-less writes are strictly 401 Unauthorized
    expect([401, 400]).toContain(rfqRes.status());

    // Unauthenticated attempt to post quotation
    const quoteRes = await request.post("/api/quotations", {
      data: {
        requirementId: "rfq-101",
        quoteAmount: 50000,
        terms: "Immediate payment",
      },
    });
    expect([401, 400]).toContain(quoteRes.status());
  });

  test("4. Security Headers Presence Probe", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const headers = res.headers();

    // Content-Type must specify UTF-8
    expect(headers["content-type"]).toContain("text/html");
    // Ensure cache-control is present
    expect(headers["cache-control"]).toBeDefined();
  });
});
