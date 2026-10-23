# MERCHANT OF INDIA — NEXT PHASE IMPLEMENTATION CHECKLIST

**Document Version:** 1.0  
**Prepared by:** Agent A0 (Project Orchestrator & Technical Lead)  
**Date:** October 2026  
**Target Milestone:** Transition from Interactive Skeleton to Production-Hardened Marketplace  

---

## Phase 1: Live PostgreSQL Persistence & Data Layer (Agent A1)
Native PostgreSQL 17 (`postgresql@17` Homebrew service, :5432 — **no Docker**) is provisioned with db `merchant_india`; the adapter layer keeps the zero-dependency SQLite fallback for bundle-only environments.
- [x] **Database Provisioning:** Local native PostgreSQL service (no Docker) — role `postgres`, database `merchant_india`, connection via `DATABASE_URL` in `.env` (gitignored; `.env.example` is the committed template).
- [x] **Prisma Migrations:** `20261022000000_init` (14 tables, 8 enums, FK constraints, cascade rules) + `20261022120000_fts` applied via `npx prisma migrate deploy`; ledger verified clean (`No pending migrations to apply`).
- [x] **Database Seeder (`prisma/seed.ts`):** Completes **100% on PostgreSQL and SQLite** — env loading repaired (tsx does not read `.env`, so the seeder now loads it itself; `USE_SQLITE=true` forces the fallback), child→parent wipe-first ordering, and the FK root cause closed: seed quotation rows referenced unseeded seller businesses (`biz-southline-engineering` → real `southline-engineering` id; `biz-ludhiana-steel-traders` now seeded as a real Ludhiana distributor profile). PG verdict: 14 users · 12 business profiles · 24 categories · 14 listings · 2 RFQs · 4 quotations · 3 audit logs, zero orphan checks.
- [x] **Full-Text Search Indexing:** PostgreSQL-only migration `20261022120000_fts` — weighted tsvector GIN index on listings (title 'A' + description 'B'), GIN on category/name search surfaces, and `serviceAreas` array index; verified serving tsquery matches via psql. (No `tags` column exists yet — revisit when one ships.)
- [x] **Phase-1 cutover slice (read paths):** `GET /api/categories`, `GET /api/listings`, `GET /api/listings/[id]` serve seeded PostgreSQL rows when the active adapter is `postgres` (`src/modules/listings/catalog-reads.ts`), merge with the preview catalog, and degrade gracefully to the unchanged preview/in-memory behavior when `local-fallback` (`meta.dataAdapter` reports the source). Contact-shielding contract unchanged.
- [x] **Phase-1.5 (table-backed writes — RFQs & quotations, Agent A5):** `POST /api/rfq` inserts `BuyRequirement` rows and `POST/PATCH /api/quotations` persist the quotation lifecycle on PostgreSQL tables when the active adapter is `postgres` (`src/modules/rfq/rfq-postgres.ts`); the `local-fallback` demo store, demo session affordances and notification hooks remain byte-identical. Duplicate bids are enforced at DB level (partial unique index → 409 `DUPLICATE_QUOTATION`) and award decisions run in a `SERIALIZABLE` transaction (double-award → 409 `QUOTE_ALREADY_ACCEPTED`). ADR-006 documents the award-state mapping (`RFQStatus` enum kept as A1's contract set; payload `ACCEPTED` tier derived from `quotations.status`), the new persisted `buy_requirements.deliveryCity/deliveryState` columns (migration `20261022150000_buy_requirement_delivery_location`), and the registered-buyer 401 gate for cookie-less RFQ posting in postgres mode. Notification triggers (`notifyRfqMatch` / `notifyQuotationReceived` / `notifyQuotationDecision`) fire in both adapters with real DB recipient ids.
- [x] **Phase-1.5 (table-backed writes — messaging, Agent A6):** `GET/POST /api/messages` serve and persist on the PostgreSQL `conversations`/`messages` tables when the active adapter is `postgres` (`src/modules/messaging/messaging-postgres.ts`): thread board + single-thread reads (401/403/404 ladder), `?with=Supplier+Name` lazy resume (find-or-create at the ADR-007 key), transactional sends (message insert + thread preview/`lastMessageAt` bump in one transaction), SSE `message.created` fan-out from DB-backed writes and `MESSAGE_NEW` notifications to real `usr-*`/`biz-*` mailboxes mirrored into the new `notifications` table (dedupeKey UNIQUE → duplicate replays never duplicate rows; read-state persists for unread badges). The `local-fallback` demo store, demo-session affordances and in-memory engine stay byte-identical. ADR-007 documents the participant-keyed conversation convention, message sender identity, notification mailbox semantics, and the registered-account 401 gate for cookie-less posting in postgres mode. Seeded threads (`th-1`…`th-4`) are surfaced and updated in place; the QA battery pins all of this against the live adapter (skips cleanly when PostgreSQL is unreachable).

---

## Phase 2: Production Authentication & Contact Privacy Shield (Agent A3)
- [x] **Real SMS Provider Integration:** Connect Indian SMS gateway architecture via environment variables (`SMS_API_KEY`, `SMS_SENDER_ID`) in `src/lib/sms.ts`, with ADR-009 production failure posture contract (`503 SMS_PROVIDER_NOT_CONFIGURED` when unconfigured).
- [x] **OTP Rate Limiting:** Enforce a maximum of 3 OTP requests per 15 minutes per IP and mobile number (`src/lib/auth/rate-limit.ts`) with `429 RATE_LIMIT_EXCEEDED` feedback.
- [x] **Seller Contact Disclosure Authorization:** Connected `/api/listings/[id]/reveal-contact` to verify active buyer session, record the unlock event in `AuditLog` (both PostgreSQL table and in-memory audit store), increment listing view counts, and unlock verified supplier contact details.
- [x] **Role Permissions Middleware:** Implemented Next.js Edge Middleware (`src/middleware.ts` & `src/lib/auth/edge-session.ts`) enforcing route protection (`/buyer/*` for authenticated sessions, `/seller` & `/seller/dashboard/*` for authenticated users, and `/admin/*` strictly for ADMIN / STAFF roles with 403 forbidden template and redirect to login).

---

## Phase 3: Seller Business Onboarding & Verification Center (Agents A4 & A7)
- [x] **5-Step Seller Onboarding Flow (`/seller/onboarding`):**
  - Step 1: Business details (Legal business name, trade name, business type: Manufacturer, Wholesaler, Service Provider).
  - Step 2: GSTIN & PAN submission with checksum format validation (15-char GSTIN regex + auto-extracted 10-char PAN).
  - Step 3: Registered address, pincode lookup, state/city mapping (real-time PIN-code resolver).
  - Step 4: First product or service listing builder (with MOQ, unit price, specifications or service areas).
  - Step 5: Document upload (GST certificate, Udyam MSME, Shop Establishment license) — submission indexes the listing, queues the admin application and writes an audit record.
- [x] **Admin Verification Queue (`/admin`):** Verify/reject buttons drive `BusinessProfile.verificationStatus`; granting instantly activates the green Verified Supplier Badge across supplier profiles, listing cards and catalog entries; rejection modal with compliance reasons; audit trail tab records reviewer-attributed events.

---

## Phase 4: Buyer Enquiries, RFQs & Quotations Pipeline (Agent A5)
- [x] **RFQ Lifecycle Management:** Status transitions (`OPEN` → `QUOTED` → `ACCEPTED` → `CLOSED`) enforced store-side with guards: first bid moves OPEN → QUOTED, awarding a bid sets ACCEPTED, and terminal/invalid transitions are rejected with typed error codes.
- [x] **Quotation Comparison View (`/buyer/quotes`):** Side-by-side comparison matrix per RFQ — supplier + verification badge, base quote, per-unit rate, GST rate/amount, invoice total, validity, delivery/freight terms — with an auto-computed "Best Value" badge for the lowest invoice total and deep-link `?rfq=&q=` highlight.
- [x] **Direct Listing Enquiry Modal:** RFQ wizard (`/post`) supports `?item=` / `?supplier=` pre-population keyed off catalog items so enquiry context attaches to the requirement; lead activity surfaces on buyer/seller dashboards.

---

## Phase 5: Real-Time Messaging & External Notifications (Agent A6)
- [x] **Real-Time Updates:** Server-Sent Events (SSE) chat transport — `/api/messages/stream` with `ready` handshake, heartbeat pings, own-send echo absorption, reconnect with Live/Offline chip, listener cleanup on abort/unmount. (Supabase Realtime not needed.)
- [x] **Threaded Messaging Persistence:** Buyer-seller conversation threads and messages persisted in the active store with optimistic UI updates and `?with=Supplier+Name` auto-thread resume. (PostgreSQL table-backed writes pending in the Phase-1.5 cutover above.)
- [x] **Notification Triggers:**
  - RFQ created → category-matched seller businesses notified (dedupe-keyed).
  - Quotation bid submitted → RFQ owner buyer alerted with GST-inclusive total.
  - Quote decision (accept/reject) → winning/losing seller businesses notified.
  - Direct message → conversation partner notified in both directions.
  - SMS/WhatsApp/Email external channel dispatch reserved behind the transport adapter (`src/lib/sms.ts`) for the Phase 2 gateway gate.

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
- [x] **Playwright E2E Test Suite:** Automated end-to-end browser tests (`tests/e2e/marketplace.spec.ts`) covering: Homepage hero & floating cards, light/dark theme toggle, catalog category filtering & detail navigation, OTP sign-in authentication, authenticated RFQ post submission, 5-step seller onboarding GSTIN validation, admin verification queue & audit log, buyer quotation comparison matrix with Best Value badge, real-time threaded messaging, and PWA manifest registration (9/9 tests passing).
- [x] **OWASP Top 10 Audit:** Automated security test suite (`tests/e2e/security.spec.ts`) validating XSS protection, SQL injection resilience on search parameters, contact shielding against unauthorized PII leakage, and CSRF / 401 unauthenticated write rejection on protected API endpoints (4/4 tests passing).
- [x] **PWA Manifest & Mobile App Icon Setup:** Complete `public/manifest.json`, offline service worker caching (`public/sw.js`), and scalable tricolor branding vector icons (`icon-192.svg` and `icon-512.svg`) with viewport theme-color configured for installable mobile & desktop PWA.
- [x] **CI/CD Integration:** Updated `.github/workflows/ci.yml` with Playwright browser installation and headless E2E verification step alongside unit tests and production builds.
