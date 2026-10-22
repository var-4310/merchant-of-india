# MERCHANT OF INDIA — NEXT PHASE IMPLEMENTATION CHECKLIST

**Document Version:** 1.0  
**Prepared by:** Agent A0 (Project Orchestrator & Technical Lead)  
**Date:** October 2026  
**Target Milestone:** Transition from Interactive Skeleton to Production-Hardened Marketplace  

---

## Phase 1: Live PostgreSQL Persistence & Data Layer (Agent A1)
Currently, demo records are held in TypeScript in-memory stores with Prisma models ready.
- [ ] **Database Provisioning:** Configure a local PostgreSQL container or cloud database (Supabase / Neon / RDS).
- [ ] **Prisma Migrations:** Run `prisma migrate dev --name init_marketplace_schema` to create physical database tables.
- [ ] **Database Seeder (`prisma/seed.ts`):** Migrate `PREVIEW_PRODUCTS`, `PREVIEW_SUPPLIERS`, `PREVIEW_CATEGORIES`, and `INDIAN_STATES_AND_UTS` into the database tables with foreign key constraints.
- [ ] **Full-Text Search Indexing:** Add PostgreSQL GIN/GiST index for title, description, category, and state queries.

---

## Phase 2: Production Authentication & Contact Privacy Shield (Agent A3)
Currently, OTP is in mock mode (`123456`) and session tokens use HMAC-SHA256 cookies.
- [ ] **Real SMS Provider Integration:** Connect Indian SMS gateway (Fast2SMS, Gupshup, or Twilio) via environment variables (`SMS_API_KEY`, `SMS_SENDER_ID`).
- [ ] **OTP Rate Limiting:** Enforce a maximum of 3 OTP requests per 15 minutes per IP/mobile number with progressive cooldowns.
- [ ] **Seller Contact Disclosure Authorization:** Connect `/api/listings/[id]/reveal-contact` to check active buyer session, record the unlock event in `AuditLog`, and log the lead on the seller's dashboard.
- [ ] **Role Permissions Middleware:** Implement Next.js middleware enforcing route protection (`/buyer/*` for registered buyers, `/seller/*` for verified business profiles, `/admin/*` strictly for admin roles).

---

## Phase 3: Seller Business Onboarding & Verification Center (Agents A4 & A7)
Currently, seller onboarding is a prototype view.
- [ ] **5-Step Seller Onboarding Flow (`/seller/onboarding`):**
  - Step 1: Business details (Legal business name, trade name, business type: Manufacturer, Wholesaler, Service Provider).
  - Step 2: GSTIN & PAN submission with checksum format validation.
  - Step 3: Registered address, pincode lookup, state/city mapping.
  - Step 4: First product or service listing builder (with MOQ, unit price, specifications or service areas).
  - Step 5: Document upload (GST certificate, Udyam MSME, Shop Establishment license).
- [ ] **Admin Verification Queue (`/admin`):**
  - Connect verify/reject buttons directly to update `BusinessProfile.verificationStatus`.
  - Issue automatic notification to the seller when the green Verified Badge is granted.

---

## Phase 4: Buyer Enquiries, RFQs & Quotations Pipeline (Agent A5)
Currently, RFQs post to an in-memory array and quote bids compute GST dynamically.
- [ ] **RFQ Lifecycle Management:** Add status transitions (`OPEN` → `QUOTED` → `ACCEPTED` → `CLOSED`).
- [ ] **Quotation Comparison View (`/buyer/quotes`):** Side-by-side comparison matrix for buyers to compare seller bids based on unit rate, delivery timeframe, freight terms, and GST breakdown.
- [ ] **Direct Listing Enquiry Modal:** Add a "Send Direct Enquiry" modal on product detail pages that attaches the listing ID and notifies the supplier.

---

## Phase 5: Real-Time Messaging & External Notifications (Agent A6)
Currently, chat stores messages in-memory with optimistic UI updates.
- [ ] **Database Persistence for Messages:** Save conversation threads and messages directly to PostgreSQL `conversations` and `messages` tables.
- [ ] **Notification Triggers:**
  - SMS/WhatsApp alert to seller when a new RFQ or direct inquiry is received.
  - SMS/Email alert to buyer when a quotation bid is submitted.
- [ ] **Real-Time Updates:** Configure Server-Sent Events (SSE) or Supabase Realtime for instant chat delivery without manual page refreshes.

---

## Phase 6: Monetization, Billing & GST Tax Invoicing (Agent A8)
Currently, `/pricing` displays transparent subscription tiers (Starter ₹0, Growth ₹1,499, Enterprise ₹4,999).
- [ ] **Razorpay Checkout SDK:** Embed Razorpay standard checkout modal for paid subscription tiers.
- [ ] **Webhook Signature Verification:** Create `POST /api/webhooks/razorpay` to securely verify payment signatures before activating `Subscription` records.
- [ ] **Automated GST Tax Invoicing:** Generate PDF/HTML tax invoices displaying Merchant of India GSTIN, seller GSTIN, 18% IGST/CGST/SGST breakdown, and HSN/SAC code.

---

## Phase 7: WordPress Data Migration & SEO Equity Preservation (Agent A9)
Currently, the migration parser is unit-tested.
- [ ] **WP-REST / XML Importer Tool:** Create an admin-operated migration utility in `/admin/migration` to import legacy blog posts and business profiles from live `https://merchantofindia.com/`.
- [ ] **301 Permanent Redirect Map:** Configure `next.config.ts` redirects mapping legacy WordPress URLs to new Next.js routes to prevent 404s and preserve Google search equity.
- [ ] **JSON-LD Schema Markup:** Inject structured B2B Schema (`Organization`, `Product`, `Service`, `BreadcrumbList`) on all public pages.

---

## Phase 8: Comprehensive QA, Security & Deployment (Agents A10 & A11)
- [ ] **Playwright E2E Test Suite:** Automated end-to-end browser tests for buyer OTP login, RFQ submission, quotation bidding, and admin approval.
- [ ] **OWASP Top 10 Audit:** Automated vulnerability scanning, CSRF token validation, input sanitization, and SQL injection prevention.
- [ ] **PWA Manifest & Mobile App Icon Setup:** Complete `manifest.json` and service worker caching for installable PWA experience on Android/iOS.
- [ ] **Staging Deployment:** Deploy to staging environment with CI/CD pipeline verification.
