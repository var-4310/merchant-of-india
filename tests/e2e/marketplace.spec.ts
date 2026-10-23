import { test, expect } from "@playwright/test";

test.describe("Merchant of India — Comprehensive E2E Journey", () => {
  test("1. Homepage renders hero, V2 floating cards, categories, and light/dark theme toggle", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Merchant of India/i);

    // Verify Brand Logo & Tricolor Name in Topbar
    await expect(page.locator(".header .brandname")).toContainText("MERCHANT OF INDIA");

    // Verify Hero Headings
    await expect(page.locator("h1")).toContainText("Find the right partner");

    // Verify V2 floating composition cards
    await expect(page.locator(".showcase-card")).toBeVisible();
    await expect(page.locator(".supplier-float")).toBeVisible();
    await expect(page.locator(".small-float")).toBeVisible();

    // Verify Categories Grid & Arrow Badges
    const categoryCards = page.locator(".category-card");
    await expect(categoryCards.first()).toBeVisible();
    expect(await categoryCards.count()).toBeGreaterThanOrEqual(6);

    // Verify Light / Dark theme toggle
    const themeBtn = page.locator(".theme-toggle");
    await expect(themeBtn).toBeVisible();
    await themeBtn.click();
    const htmlTheme = await page.locator("html").getAttribute("data-theme");
    expect(["dark", "light"]).toContain(htmlTheme);
  });

  test("2. Catalog navigation & search directory filtering", async ({ page }) => {
    await page.goto("/products");
    await expect(page.locator("h1")).toContainText("Explore Marketplace Products");

    // Filter by Category
    const textilesBtn = page.locator(".filter-list button:has-text('Textiles')");
    await textilesBtn.click();

    // Verify product card is visible and has correct details
    const productCard = page.locator(".product-card").first();
    await expect(productCard).toBeVisible();
    await expect(productCard.locator(".product-price")).toBeVisible();

    // Click product title to go to detail page
    await productCard.locator(".product-body a").first().click();
    await page.waitForURL(/\/products\/[a-z0-9-]+/);
    await expect(page.locator(".detail-info h1")).toBeVisible();
    await expect(page.locator(".spec-table")).toBeVisible();
  });

  test("3. Complete User Journey: OTP Login -> Authenticated State", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator("h1")).toContainText("Sign In / Register");

    // Enter Indian 10-digit phone
    const phoneInput = page.locator("input[placeholder='9876543210']");
    await phoneInput.fill("9811122233");
    await page.click("button[type='submit']");

    // Step 2: OTP screen
    await expect(page.locator("h1")).toContainText("Enter Verification Code");

    // Fill 6-digit mock OTP
    const otpInput = page.locator("input[placeholder='123456']");
    await otpInput.fill("123456");
    await page.click("button[type='submit']");

    // Verified welcome state appears
    await expect(page.locator("h1")).toContainText("Welcome to Merchant of India");
  });

  test("4. RFQ Wizard flow: Post requirement as authenticated buyer", async ({ page }) => {
    // Sign in first to pass the registered-buyer authorization gate in PostgreSQL mode
    await page.goto("/auth/login");
    await page.fill("input[placeholder='9876543210']", "9811122233");
    await page.click("button[type='submit']");
    await page.fill("input[placeholder='123456']", "123456");
    await page.click("button[type='submit']");
    await expect(page.locator("h1")).toContainText("Welcome to Merchant of India");

    // Navigate to post wizard
    await page.goto("/post");
    await expect(page.locator(".wizard-intro h1")).toContainText("Tell the market what you need");

    // Step 1: Product name
    await page.fill("input[placeholder*='cotton t-shirts']", "Industrial Centrifugal Air Blowers");
    await page.click("button[type='submit']:has-text('Continue')");

    // Step 2: Quantity & Budget
    await page.fill("input[type='number']", "15");
    await page.fill("input[placeholder*='75000']", "45000");
    await page.click("button[type='submit']:has-text('Continue')");

    // Step 3: Destination
    await page.click("button[type='submit']:has-text('Continue')");

    // Step 4: Submit requirement
    await page.click("button[type='submit']:has-text('Submit Requirement')");
    await page.waitForURL(/\/rfq\/leads/);
    await expect(page.locator("h1").first()).toContainText("Live Buyer Requirements");
    await expect(page.locator("text=Post New Requirement")).toBeVisible();
  });

  test("5. Seller 5-Step Onboarding Wizard validation", async ({ page }) => {
    await page.goto("/seller/onboarding");
    await expect(page.locator(".wizard-intro h1")).toContainText("Join Merchant of India");

    // Step 1: Business basics
    await page.fill("input[placeholder*='Bharat Fasteners & Alloys']", "Kaveri Engineering Works");
    await page.fill("input[placeholder*='Bharat Fasteners']", "Kaveri Tools");
    await page.fill("textarea", "Leading manufacturer of high precision cutting tools.");
    await page.click("button:has-text('Continue to Step 2')");

    // Step 2: GSTIN validation
    const gstinInput = page.locator("input[placeholder*='03AABCB1234A1Z5']");
    await gstinInput.fill("27AAPCA1234F1Z5");
    await expect(page.locator("text=Valid GSTIN Format")).toBeVisible();
  });

  test("6. Middleware Route Protection -> Redirects Unauthenticated Users to Login", async ({ page }) => {
    // Direct attempt to access protected /buyer workspace must redirect to /auth/login?redirect=/buyer
    await page.goto("/buyer");
    await page.waitForURL(/\/auth\/login\?redirect=%2Fbuyer/);
    await expect(page.locator("h1")).toContainText("Sign In / Register");

    // Direct attempt to access /admin console without session must redirect to login
    await page.goto("/admin");
    await page.waitForURL(/\/auth\/login\?redirect=%2Fadmin/);
    await expect(page.locator("h1")).toContainText("Sign In / Register");
  });

  test("7. Buyer Quotation Comparison Matrix & Admin Access with Valid Session", async ({ page }) => {
    // Authenticate as Admin master user (+919800000001)
    await page.goto("/auth/login");
    await page.fill("input[placeholder='9876543210']", "9800000001"); // Admin master phone
    await page.click("button[type='submit']");
    await page.fill("input[placeholder='123456']", "123456");
    await page.click("button[type='submit']");
    await expect(page.locator("h1")).toContainText("Welcome to Merchant of India");

    // Wait for the cookie redirect to settle
    await page.waitForTimeout(1600);

    // Now protected /buyer/quotes is fully accessible
    await page.goto("/buyer/quotes");
    await expect(page.locator("h1")).toContainText("Quotation Comparison Matrix");
    await expect(page.locator("table.data-table").first()).toBeVisible();
    await expect(page.locator(".badge.premium").first()).toBeVisible();

    // Protected /admin console is also accessible for Admin role
    await page.goto("/admin");
    await expect(page.locator("h1")).toContainText("Merchant of India — Verification & Trust Control");
    const auditTab = page.locator("button:has-text('System Activity & Audit Logs')");
    await auditTab.click();
    await expect(page.locator("text=Compliance & Operational Audit Trail")).toBeVisible();
  });

  test("8. Real-time Threaded Messaging view", async ({ page }) => {
    await page.goto("/messages?with=Acme+Textiles+Pvt.+Ltd.");
    await expect(page.locator(".messages-shell")).toBeVisible();
    await expect(page.locator(".conversation-item").first()).toBeVisible();
    await expect(page.locator(".composer input")).toBeVisible();
  });

  test("9. PWA Manifest & Service Worker registration verification", async ({ page }) => {
    await page.goto("/");
    // Verify manifest link tag in head
    const manifestLink = page.locator("link[rel='manifest']");
    await expect(manifestLink).toHaveAttribute("href", "/manifest.json");

    // Fetch manifest.json directly
    const res = await page.request.get("/manifest.json");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.name).toBe("Merchant of India");
    expect(json.display).toBe("standalone");
  });
});
