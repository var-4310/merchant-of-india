# ARCHITECTURE SPECIFICATION — MERCHANT OF INDIA

**Document Version:** 1.0  
**Status:** Approved by A0 Lead Orchestrator  
**Date:** October 2026  

---

## 1. System Overview

Merchant of India is designed as a **Modular Monolith** built on **Next.js (App Router)** with **TypeScript**, powered by **PostgreSQL** and styled with **Tailwind CSS**.

### Key Architectural Tenets:
1. **B2B & B2C Directory Model (No Cart/Checkout for Goods):** The platform connects buyers and suppliers; it does not process commercial fulfillment or buyer payments for third-party goods.
2. **Contact Shielding & Server-Side Authorization:** Private contact info (phone numbers, WhatsApp, raw emails) is never sent to the browser unless the requester is authenticated and explicitly authorized.
3. **Dual Role Account:** One user account can act as a buyer and can activate a seller business profile without logging into a separate account.
4. **Distinct Product vs Service Data Schemas:** Products (specifications, MOQ, unit prices, supply capacity) vs Services (hourly/project rates, service areas, qualifications) have distinct lifecycle and attributes.
5. **Pan-India Geographic Coverage:** Pre-seeded hierarchical dataset of 28 States, 8 Union Territories, and districts/cities.
6. **Multilingual Ready:** Initial launch support for English, Hindi (हिंदी), and Telugu (తెలుగు).

---

## 2. Directory Structure Conventions

```
MechantIndia_Opencode/
├── .github/
│   └── workflows/          # CI/CD Workflows (A11)
├── docs/                   # Engineering & Architecture Documentation (A0 + All)
├── prisma/                 # Schema definitions & migrations (A1)
├── public/                 # Static assets, PWA icons, manifest
├── src/
│   ├── app/                # Next.js App Router pages and route handlers
│   │   ├── (auth)/         # Sign-in, OTP verification, onboarding
│   │   ├── (public)/       # Home, category browsing, listing detail, business profile
│   │   ├── (dashboard)/
│   │   │   ├── buyer/      # Buyer leads, quotations, saved items
│   │   │   ├── seller/     # Seller catalog, inquiries, leads, subscription
│   │   │   └── admin/      # Platform admin, moderation, verification, metrics
│   │   └── api/            # REST API route handlers
│   ├── components/         # Shared UI Design System components (A2)
│   │   ├── ui/             # Core primitives (Button, Input, Modal, Badge, etc.)
│   │   ├── layout/         # Header, Footer, Navigation, Dashboard Sidebar
│   │   └── modules/        # Module-specific widgets
│   ├── lib/                # Shared utilities
│   │   ├── db.ts           # Database client instance
│   │   ├── auth.ts         # Session & authentication utilities (A3)
│   │   ├── sms.ts          # SMS gateway adapter
│   │   └── errors.ts       # Application error classes
│   ├── modules/            # Domain service modules
│   │   ├── auth/           # Authentication domain logic (A3)
│   │   ├── businesses/     # Business profile service (A4)
│   │   ├── listings/       # Product & Service catalog (A4)
│   │   ├── search/         # Full-Text Search service (A4)
│   │   ├── rfq/            # Enquiries, RFQ & Quotation service (A5)
│   │   ├── messaging/      # Messaging & notification service (A6)
│   │   ├── verification/   # Verification & moderation service (A7)
│   │   ├── billing/        # Subscriptions, monetization & payments (A8)
│   │   └── migration/      # WordPress import & SEO redirects (A9)
│   └── types/              # Cross-cutting TypeScript definitions
└── tests/                  # Automated test suites (A10)
    ├── unit/
    ├── integration/
    └── e2e/
```

---

## 3. Technology Choices

| Component | Selected Technology | Justification |
| :--- | :--- | :--- |
| **Framework** | Next.js 15+ (App Router) + React 19 | SSR/SSG for SEO, server actions/route handlers for secure API layer |
| **Language** | TypeScript (Strict mode) | Type safety, end-to-end contract validation |
| **Styling** | Tailwind CSS v4 + Lucide Icons | Rapid responsive UI, clean brand theming (Orange/White/Green) |
| **Database** | PostgreSQL | Relational integrity, ACID compliance, native Full-Text Search |
| **ORM / Migration** | Prisma ORM | Strong TypeScript generation, declarative migrations, schema introspection |
| **Authentication** | Custom / NextAuth / Iron-Session with Phone OTP | Seamless Indian mobile-first onboarding (+ optional email/pass) |
| **Payments** | Razorpay SDK | Standard payment provider for Indian subscriptions, GST compliance |
| **Testing** | Vitest / Jest + Playwright | Fast unit tests and comprehensive E2E browser tests |
