# FEATURES & CHANGE DOCUMENTATION — MERCHANT OF INDIA

**Document Version:** 1.1
**Maintained by:** Agent A0 (Project Orchestrator & Technical Lead)
**Last Updated:** 22 October 2026
**Status Reference:** Every feature listed here is implemented, regression-audited and committed. The Fixes & Hardening Log records defects that were found and closed.

---

## 1. Platform Overview

Merchant of India is a nationwide **B2B + B2C marketplace** that connects Indian buyers and suppliers. It is a **directory + RFQ/quotation platform, not a cart/checkout store** — buyers discover suppliers, post buy requirements, compare GST-inclusive quotations, and negotiate. The platform ships as a Next.js 16 (App Router, React 19, Turbopack) monolith with TypeScript, Tailwind v4 design tokens, PostgreSQL via Prisma for production and a zero-dependency SQLite fallback for local development.

### Blueprint Non-Negotiables (enforced in code)

| Pillar | Enforcement |
| :--- | :--- |
| No cart/checkout for third-party goods | No cart UI or commerce endpoints; procurement runs exclusively through RFQ → quotation flows |
| Contact shielding | Phone/WhatsApp/email raw values never reach the browser without an authorized session (`maskSellerContact()`, `resolveDemoSession()`) |
| One account, dual role | Single user identity can act as buyer and activate a seller business profile (`usr-*` / `biz-*` mailboxes) |
| Distinct Product vs Service schemas | Separate product attribute (MOQ, price band, specs, supply capacity) vs service attribute (rate type, service areas, qualifications) paths |
| Pan-India coverage | States/UTs + district data, PIN-code lookup mapping |
| Multilingual ready | EN/HI/TE plan wired into locale-ready markup and copy tokens |
| Verification independent from monetization | Green Verified Supplier Badge is granted by admin review, not by paid subscription tier |

---

## 2. Feature Matrix — What Is Live Today

### 2.1 Public Discovery & Catalog

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-01 | Tricolor design system | `src/styles/preview.css`, `src/components/preview/*` | Navy header (`#0f172a`), saffron (`#ff9933`) & green (`#138808`) brand tokens, floating hero cards, SVG icon system (`SvgIcon`) |
| F-02 | Homepage hero & categories | `src/app/page.tsx` | Navy hero with CTA strip, category tiles, featured listings, floating visual cards matching the V2 preview reference |
| F-03 | Products directory | `src/app/products/**` | Catalog grid of product listings with verification badges, category filters |
| F-04 | Product detail page | `src/app/products/[id]/page.tsx` | Price band per unit, MOQ, technical specifications, supply capacity, supplier verification status |
| F-05 | Services directory | `src/app/services/page.tsx` | Service listing with hourly/project/fixed/per-day rate types and service areas |
| F-06 | Supplier directory & profiles | `src/app/suppliers/[id]/page.tsx`, `suppliers/page.tsx` | Business profiles (GSTIN status, business type, year established) with contact-shielded details |
| F-07 | Unified catalog search | `src/app/search/page.tsx` | Searches products, services **and** supplier profiles from one unified catalog; keyword/category/state filters; state abbreviation mapping (`TN` → Tamil Nadu, `DL` → Delhi, `TS` → Telangana…); type-switch All/Products/Services/Suppliers |

### 2.2 Authentication & Contact Privacy

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-08 | Phone OTP sign-in | `src/app/auth/login/page.tsx`, `src/app/api/auth/otp/send`, `.../verify` | Indian 10-digit sanitization (`+91`, `0` prefixes stripped); dev mode accepts mock code `123456` |
| F-09 | HMAC-SHA256 sessions | `src/lib/auth/session.ts`, `src/app/api/auth/me` | Signed HTTP-only cookies, tamper-detection rejects forged payloads (unit-tested) |
| F-10 | Contact shielding (server-side) | `src/lib/auth/demo-session.ts` + shielded API responses | Raw `sellerPhone` is only returned to the RFQ owner buyer, the seller's own bid, or ADMIN/STAFF sessions; everyone else receives masked `+91 98••• •••••` with `contactShielded: true` |
| F-11 | Demo-buyer session fallback | `src/lib/auth/demo-session.ts` | Cookie-less preview requests resolve to the designated demo buyer (`usr_buyer_delhi`) **only** while the in-memory store is the active adapter and runtime is non-production; automatically deactivates on a live PostgreSQL adapter/production |

### 2.3 RFQs, Quotations & Buyer Procurement

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-12 | 4-step RFQ wizard | `src/app/post/page.tsx` | Item → quantity/unit → budget/delivery details → destination; posts to `POST /api/rfq`; `?item=` / `?supplier=` pre-population; Suspense-wrapped query params |
| F-13 | Live requirements board | `src/app/rfq/leads/page.tsx` | All RFQs (seeded + live submissions), seller bid form with selectable GST rate (0/5/12/18/28%) and live GST math card (base + GST = total) |
| F-14 | Quotation lifecycle API | `src/app/api/quotations/route.ts` | `GET` (filter by `requirementId`/`status` w/ meta counts), `POST` (server-computed GST, duplicate-business 409, RFQ-not-active 409), `PATCH` (PENDING → ACCEPTED/REJECTED; terminal-state 409; expiry guard; 409 double-award protection) |
| F-15 | Buyer comparison matrix | `src/app/buyer/quotes/page.tsx` | Side-by-side matrix per RFQ: supplier + verification badge, base quote, per-unit rate, GST rate/amount, invoice total, validity, delivery/terms, status and actions; **"Best Value" badge** auto-flags the lowest invoice total; deep-link `?rfq=&q=` highlight + scroll |
| F-16 | Buyer workspace | `src/app/buyer/page.tsx`, `src/components/preview/BuyerSideNav.tsx` | Shared sidebar with live lead/quote counts, recent quotations link into the comparison matrix, live activity feed (real notifications) |
| F-17 | Seller catalog health | `src/app/seller/page.tsx` | Leads, listing status and conversations surfaced to sellers |

### 2.4 Seller Onboarding & Admin Verification

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-18 | 5-step onboarding wizard | `src/app/seller/onboarding/page.tsx`, `src/app/api/seller/onboarding` | ① Business identity & type ② GSTIN (15-char regex) + auto-extracted PAN (10-char regex) ③ Registered address + instant PIN-code lookup ④ First listing builder (Product MOQ/specs vs Service rates/areas) ⑤ KYC document submission — submission indexes the listing, pushes the admin application and writes an audit record |
| F-19 | PIN-code geo resolver | `src/data/pincodes.ts`, `src/app/api/locations/lookup` | Real-time state/city/district prefill from Indian PIN codes |
| F-20 | Admin verification center | `src/app/admin/page.tsx`, `src/app/api/admin/verification` | Search by business name/GSTIN/PAN, status tabs (ALL/PENDING/VERIFIED/REJECTED); **Approve & Verify instantly activates the green Verified Supplier Badge** across supplier profiles, listing cards and catalog entries; rejection modal with compliance reasons; live badge propagation |
| F-21 | Compliance audit trail | `src/app/admin/page.tsx` (Audit tab) | Chronological, reviewer-attributed action log (verification approvals, rejections, onboarding events) |

### 2.5 Messaging & Notifications

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-22 | Threaded conversations | `src/app/messages/page.tsx`, `src/app/api/messages` | Buyer-seller threads persisted in the store; `?with=Supplier+Name` auto-resumes/creates the thread |
| F-23 | Real-time chat (SSE) | `src/app/api/messages/stream`, `src/app/messages/page.tsx` | Server-Sent Events push incoming messages without refresh; `ready` handshake, heartbeat pings, own-send echo absorbed, reconnect with Live/Offline chip, cleanup on unmount |
| F-24 | Notification engine | `src/modules/messaging/notifications.ts`, `src/modules/messaging/events.ts` | Typed events, dedupe-keyed producer, per-recipient preferences, in-memory log. Triggers wired: **RFQ created → matching sellers** (category match) · **Quote submitted → RFQ owner buyer** · **Quote decision → winning/losing sellers** · **Message → conversation partner** |
| F-25 | Notifications API | `src/app/api/notifications` | `GET` feed + unread count (user *and* `biz-*` mailbox), `PATCH` mark-read |
| F-26 | Unread badges & live activity | `src/components/preview/NotificationBadge.tsx`, `/buyer` panel | Header inbox dot badge, unread chip on buyer dashboard, "Mark all read" action |
| F-27 | SMS transport adapter | `src/lib/sms.ts` | Provider-swappable adapter: structured mock payload log in dev, refused-with-reason in production until Phase 2 gateways; capped dispatch log; `SMS_API_KEY`/`SMS_SENDER_ID` env contract reserved |

### 2.6 Data Layer, Quality & Tooling

| # | Feature | Where | Details |
| :--- | :--- | :--- | :--- |
| F-28 | Dual database workflow | `prisma/schema.prisma`, `src/lib/db.ts`, `scripts/setup-local-db.ts` | Production PostgreSQL schema (14 models, 8 enums, FK constraints, cascade deletes, indexes) deployed via `prisma migrate deploy` (incl. the FTS migration below); zero-dependency SQLite fallback (`npm run db:local:setup`) with auto adapter detection; explicit `DATA_ADAPTER=postgres\|local-fallback` override documented in `.env.example` |
| F-29 | Master seeder | `prisma/seed.ts` | **14 users**, verified & pending suppliers (12 businesses incl. the Ludhiana distributor), 24 hierarchical categories, 14 listings, 2 RFQs with 4 18%-GST quotations, audit logs, pan-India location data; loads `.env` itself (tsx does not), honors `USE_SQLITE=true`, wipes child→parent records first — completes 100% on BOTH adapters |
| F-30 | Pricing & subscription tiers (display) | `src/app/pricing/page.tsx` | Starter ₹0 / Growth ₹1,499 / Enterprise ₹4,999 tiers with transparent verification-independence messaging; Razorpay activation pending Phase 6 |
| F-31 | Regression suite | `tests/unit/suite.test.ts` | **14 blocks, 100% green**: OTP generation/validation, HMAC signing, cookie tamper-detection, A9 redirect engine, RFQ store + GST math, Phase-4 quotation engine (REST contracts via real `NextRequest`, ownership gates, lifecycle), A1 seeder integrity, adapter detection + `DATA_ADAPTER` override, catalog read cutover sources, shielding contract `/api/listings`, categories contract, A7 verification lifecycle, Phase-5 notifications/SSE contract |
| F-32 | CI pipeline | `.github/workflows/ci.yml` | GitHub Actions on push/PR: install → Prisma generate → ESLint → unit tests → production build (Turbopack, 52 routes) |
| F-33 | Light/Dark mode | `src/components/preview/PreviewHeader.tsx`, `src/app/layout.tsx` | Sun/moon toggle in desktop + mobile drawer, `data-theme` switching, `localStorage` persistence, anti-FOUC init script with `suppressHydrationWarning` |
| F-34 | SEO migration engine (module) | `src/modules/migration/importer.ts` | WordPress URL → Next.js route resolution and 301 mapping logic, covered by unit tests; admin utility + `next.config` redirects land in Phase 7 |
| F-35 | Live PostgreSQL adapter & catalog read cutover | `src/modules/listings/catalog-reads.ts`, `src/app/api/categories/route.ts`, `src/app/api/listings/**` | On the `postgres` adapter the three read APIs serve seeded database rows (joined to business + category + owning contact) with `meta.dataAdapter: "database"`; on `local-fallback` they preserve the historical in-memory preview catalog verbatim; any DB failure degrades gracefully to the static sources instead of 500-ing. Contact shielding unchanged (Blueprint rule #6) |
| F-36 | In-database full-text search | `prisma/migrations/20261022120000_fts/migration.sql` | PostgreSQL-only weighted tsvector GIN index on listings (title 'A' + description 'B'), GIN on category name/description and business names, plus a `serviceAreas` array index; verified serving tsquery matches (solar rooftop / fasteners). SQLite environments never replay migration files — the designed guard |

---

## 3. Fixes & Hardening Log

Defects found, root-caused and closed during integration audits.

### F-fix-1 · Light/Dark mode restored + hydration-safe
The preview reference shipped a theme toggle that was missing from the initial build. Implemented toggle in desktop header + mobile drawer with sun/moon icons, `localStorage` persistence, and an anti-flash initialization script (`suppressHydrationWarning` on `<html>` to prevent hydration mismatch). Theme state changes are guarded with `requestAnimationFrame` to avoid cascading render churn.

### F-fix-2 · WCAG AAA primary-button contrast
Primary buttons were adjusted to dark-ink text (`#152332`) on saffron (`#ff9933`), measuring **7.48:1 – 8.38:1** contrast ratio — exceeding the WCAG **AAA** 7:1 threshold (addressing the A10 audit recommendation).

### F-fix-3 · Search harmonized onto the unified catalog
`/search` previously browsed a legacy mock list while `/products` used the unified catalog. Search now reads the unified catalog (products + services + suppliers) with category/state filters and the listings API (`/api/listings`) exposes the same unified set, so both surfaces never diverge.

### F-fix-4 · Build-safe dynamic query params
Recurring Next.js build failures from `useSearchParams` during prerender were eliminated by wrapping every dynamic-query client surface (`/post`, `/messages`, `/buyer/quotes`, `/search`) in `<Suspense>` boundaries.

### F-fix-5 · Strict ESLint / React 19 type cleanup
The cross-module regression audit surfaced `prefer-const` violations and unsafe `any` types introduced across route handlers; all replaced with strict typed models (`0 errors, 0 warnings` restored).

### F-fix-6 · Next 16 SSE route-export compatibility
Next 16.4.2 **rejects** `export const dynamic = "force-dynamic"` in combination with `cacheComponents: true`. The SSE route instead establishes request-time behavior by touching `request.headers`/`request.cookies`; build output confirms `/api/messages/stream` compiles as `ƒ (Dynamic)`.

### F-fix-7 · Readonly `NODE_ENV` typing in tests
Test code assigned into readonly `process.env.NODE_ENV`, breaking typecheck. Replaced with a compile-safe env accessor.

### F-fix-8 · Contact Shield violation on quotations GET (F-001 — Medium)
`GET /api/quotations` leaked raw `sellerPhone` to unauthenticated visitors. **Fix:** per-row `contactShielded` payloads — raw contact only for owning buyer / submitting seller / ADMIN/STAFF; all others receive masked phone with intact commercial data, plus a `contactShieldedCount` meta field. Regression tests now assert masking per session state and zero raw-field leakage.

### F-fix-9 · Unauthenticated quote decisions (F-002 — Low)
`PATCH` allowed accept/reject with no cookie. **Fix:** decisions now require a session; an owner-mismatch session receives **403 in every mode** (including demo); only the documented cookie-less *demo adapter* affordance maps to the demo buyer, and it cleanly deactivates on a real data adapter or in production. Tests assert 401/403 paths with no-store-mutation guarantees and demo-buyer success.

### F-fix-10 · Silent failure on seller bid submission (F-003 — Low)
The `/rfq/leads` bid form ignored non-200 API responses (e.g. `409 DUPLICATE_QUOTATION` showed nothing). **Fix:** error codes are mapped to visible toasts (preview.css toast system) with handling for malformed JSON and network failures; success path unchanged.

### F-fix-11 · Seeder FK violation — quotations referencing unseeded seller businesses (P2003, Both adapters)
`npm run db:seed` crashed with `P2003` while creating quotation `quo-202`. **Root cause (two layers):**
1. `tsx prisma/seed.ts` never loaded `.env` (only the Prisma CLI does), so `DATABASE_URL` was unset and the seeder silently took the SQLite bundle path instead of PostgreSQL.
2. The FK itself: seeded quotations referenced seller businesses that were never seeded — `biz-southline-engineering` (correct real id is `southline-engineering` from `PREVIEW_SUPPLIERS`) and `biz-ludhiana-steel-traders` (not in any supplier pool). A stale `dev.db` from a previous crash exposed the error mid-run.

**Fix:** dependency-free `.env` loader in the seeder (set-if-unset, quote-aware) with `USE_SQLITE=true` as an explicit SQLite selector; demo quotation rows now reference real seeded business ids; Ludhiana Steel Traders added to the seeded supplier set (closing the ARCHITECTURE.md Ludhiana gap). Seeder now runs 100% on PostgreSQL (14 users / 12 businesses / 24 categories / 14 listings / 2 RFQs / 4 quotes, zero orphans) and on SQLite. `buy_requirements.quotesCount` is now computed from the quotes actually persisted per requirement, and quotation statuses persist from the demo store instead of a hardcoded `PENDING`.

---

## 4. API Surface (implemented)

| Endpoint | Methods | Notes |
| :--- | :--- | :--- |
| `/api/auth/otp/send` | POST | OTP generation (mock `123456` in dev) |
| `/api/auth/otp/verify` | POST | Code verification → session cookie |
| `/api/auth/me` | GET | Session identity probe |
| `/api/categories` | GET | Hierarchical category taxonomy |
| `/api/locations` / `/api/locations/lookup` | GET | State/district data · PIN code resolver |
| `/api/listings` + `/api/listings/[id]` | GET | Unified catalog (products/services + preview catalog) |
| `/api/rfq` | GET/POST | Requirements board; creation fans out seller-match notifications |
| `/api/quotations` | GET/POST/PATCH | GST math, lifecycle decisions, contact-shielded payloads |
| `/api/messages` | GET/POST | Thread list + persistence; publishes events + notifications |
| `/api/messages/stream` | GET (SSE) | Real-time push channel |
| `/api/notifications` | GET/PATCH | Feed, unread count, mark-read |
| `/api/admin/verification` | POST/GET | Verify/reject applications; audit log retrieval (`?type=logs`) |
| `/api/seller/onboarding` | POST | 5-step submission → profile + indexed listing + audit record |

All responses use the shared `ApiResponse<T>` envelope (`success/data/error/meta`) per `docs/API_CONTRACTS.md`.

---

## 5. Verification Gates (per change)

Every shipped feature must pass the three-gate audit before merge:

1. **Tests:** `npx tsx tests/unit/suite.test.ts` → all 14 blocks green
2. **Lint:** `npm run lint` → 0 errors, 0 warnings
3. **Build:** `npm run build` → clean compile (Next 16.4.2 Turbopack, 52 routes)

Latest full audit verdict: **all gates PASS, regression-clean** — including the live PostgreSQL smoke (`DATA_ADAPTER=postgres npx next start` serving seeded rows on `/api/categories`, `/api/listings`, `/api/listings/[id]`) and SQLite-fallback parity.

---

## 6. Running It Locally

```bash
npm install
npm run db:local:setup   # optional: initialize SQLite fallback dev.db
npm run dev              # http://localhost:3000
npm test                 # regression suite (14 blocks)
npm run lint             # ESLint
npm run build            # production build
npm run db:seed          # hydrate the LIVE PostgreSQL database (default)
USE_SQLITE=true npm run db:seed   # hydrate the offline SQLite bundle instead
```

Adapter dial: shells/environments with both a PostgreSQL URL and a SQLite bundle resolve to the bundle (preview posture). Set `DATA_ADAPTER=postgres` (or `local-fallback`) to force one — e.g. verify seeded PostgreSQL rows via `DATA_ADAPTER=postgres npx next start -p 3210` against a prod build; `meta.dataAdapter` on catalog responses reports what served your request.

**Environment variables (reserved):** `DATABASE_URL` (PostgreSQL, or `USE_SQLITE=true` for local), `DATA_ADAPTER` (optional explicit adapter override), `AUTH_SECRET` (HMAC), `SMS_PROVIDER` / `SMS_API_KEY` / `SMS_SENDER_ID` (Phase 2). No real secrets are present in the repo (`.env` is gitignored; `.env.example` is the template).

**Demo credentials:** any valid 10-digit phone + mock OTP `123456` (dev only).

---

## 7. Pending Roadmap (not yet implemented)

| Phase | Scope | Notes |
| :--- | :--- | :--- |
| Phase 1.5 | RFQ/quotation/messaging table-backed writes (see CHECKLIST.md) | Read paths already cutover (F-35); demo stores + demo-buyer fallback retire here, incl. the demo-only `ACCEPTED` RFQ tier vs the `RFQStatus` contract |
| Phase 2 | Real SMS gateway (Fast2SMS/Gupshup/Twilio), OTP rate limiting, role middleware | Adapter hook already production-ready (`resolveSmsAdapter()`); middleware for `/buyer` `/seller` `/admin` protection not yet installed |
| Phase 6 | Razorpay checkout, webhook activation, GST tax invoices | Tier display live; billing module pending |
| Phase 7 | Admin migration utility, `next.config` 301 redirects, JSON-LD schemas | Redirect/URL engine module + tests shipped (F-34); wiring pending |
| Phase 8 | Playwright E2E, OWASP audit, PWA manifest, staging deploy | — |
