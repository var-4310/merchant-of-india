# Merchant of India 🇮🇳

A nationwide **B2B + B2C marketplace** connecting Indian buyers and suppliers — built as a directory + RFQ/quotation platform, not a cart/checkout store. Buyers discover verified suppliers across every state and union territory, post buy requirements, and compare GST-inclusive quotations, while sellers onboard in five steps and win business through transparent bidding.

Built with **Next.js 16 (App Router, React 19, Turbopack)** · TypeScript (strict) · Tailwind CSS v4 · **PostgreSQL + Prisma** (production) with a zero-dependency SQLite fallback for offline development.

> 📘 **Complete feature documentation:** [`docs/FEATURES.md`](docs/FEATURES.md)

---

## Feature Snapshot

| Domain | Highlights |
| :--- | :--- |
| **Discovery** | Unified catalog search (products · services · suppliers), hierarchical categories, product/service detail pages, supplier profiles |
| **Contact Shield** | Raw phone/email never reach the browser without an authorized session — masked `+91 98••• •••••` responses with `contactShielded` flags |
| **Auth** | Phone OTP sign-in, HMAC-SHA256 signed session cookies, tamper-detection (mock OTP `123456` in dev) |
| **RFQs & Quotes** | 4-step post wizard, live leads board, seller bids with live GST math (0–28%), buyer-side side-by-side comparison matrix with "Best Value" award and double-award protection |
| **Seller Onboarding** | 5-step wizard: business identity → GSTIN/PAN validation → PIN-code lookup address → first listing builder → KYC documents |
| **Admin Verification** | Live queue with instant green Verified Badge activation, rejection reasons, compliance audit trail |
| **Messaging** | Threaded buyer-seller chat with **Server-Sent Events** real-time delivery and live/offline status |
| **Notifications** | Event engine triggering on RFQ creation (matching sellers), new quotes (buyer), award decisions (sellers), and messages (partner) — unread badges + mark-all-read |
| **Theme** | Light/Dark toggle with persistence and FOUC-free initialization, tricolor design system |
| **Data Layer** | PostgreSQL schema (14 models) via `prisma migrate deploy`, or `npm run db:local:setup` SQLite fallback — same seeder hydrates both |

---

## Quick Start

```bash
npm install
npm run db:local:setup   # optional — provisions SQLite dev.db (no Docker/Postgres needed)
npm run dev              # → http://localhost:3000
```

**Demo login:** any valid 10-digit Indian phone + OTP `123456` (dev mode).

## Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Development server |
| `npm run build` | Production build (Turbopack) |
| `npm run lint` | ESLint (0 warnings enforced) |
| `npm test` | 10-block regression suite (`tests/unit/suite.test.ts`) |
| `npm run db:local:setup` | Initialize local SQLite adapter + client |
| `npm run db:seed` | Hydrate categories, users, listings, RFQs, quotations (adapter-aware) |

## CI

Every push/PR runs [GitHub Actions CI](.github/workflows/ci.yml): install → Prisma generate → ESLint → unit tests → production build.

## Documentation

- [`docs/FEATURES.md`](docs/FEATURES.md) — every implemented & fixed feature, API surface, fix log, roadmap
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design, directory conventions, dual-database workflow
- [`docs/API_CONTRACTS.md`](docs/API_CONTRACTS.md) — response envelope & domain contracts
- [`docs/CHECKLIST.md`](docs/CHECKLIST.md) — phase-by-phase implementation roadmap
- [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) — module status matrix

## Roadmap Highlights

Real SMS gateway integration (adapter ready) → Razorpay subscriptions & GST tax invoicing → WordPress migration & 301 SEO preservation (engine shipped) → Playwright E2E + PWA. See [`docs/CHECKLIST.md`](docs/CHECKLIST.md).
