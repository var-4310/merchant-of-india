# AGENT REGISTRY & SPECIALIST ALLOCATION — MERCHANT OF INDIA

**Orchestrator:** Agent A0 (Project Orchestrator & Technical Lead)  
**Execution Mode:** Single Orchestrator with Specialist Sub-Agents / Directed Workflows

---

## 1. Specialist Roster & Assigned Responsibilities

| Agent ID | Role Name | Primary Responsibility | Assigned Model Recommendation | Allowed File Scope |
| :--- | :--- | :--- | :--- | :--- |
| **A0** | Project Orchestrator & Technical Lead | Overall architecture, contract enforcement, milestone tracking, integration, final verification | Main Orchestrator (Gemini 3.8 Flash / MiMo-V2.6-Flash) | `docs/**`, root configs, orchestration |
| **A1** | Architecture & Database Specialist | PostgreSQL relational schema, migrations, data integrity, indexes, ORM models | MiMo-V2.6-Flash + Nemotron 3 Ultra review | `src/db/**`, `prisma/**`, migrations, `src/types/db.ts` |
| **A2** | UI/UX & Design System Specialist | Design tokens (Orange/White/Green), responsive mobile-first UI components, layouts, PWA manifest | MiMo-V2.6-Flash + Nemotron 3.5 Super VL | `src/components/**`, `src/app/**`, `styles/**` |
| **A3** | Authentication & Security Specialist | Phone OTP, RBAC permissions, session management, secret isolation, rate limiting | MiMo-V2.6-Flash + independent review | `src/auth/**`, `src/lib/auth/**`, `middleware.ts` |
| **A4** | Listings, Categories & Search Specialist | Product & Service schemas, hierarchical categories, Indian states/districts, Postgres FTS | MiMo-V2.6-Flash | `src/modules/listings/**`, `src/modules/categories/**`, `src/modules/search/**` |
| **A5** | Enquiries, RFQs & Quotations Specialist | Buy leads, custom requirement posting, direct seller enquiries, quotation builder | MiMo-V2.6-Flash | `src/modules/rfq/**`, `src/modules/enquiries/**`, `src/modules/quotations/**` |
| **A6** | Messaging & Notifications Specialist | Buyer-seller conversation thread, real-time messaging, SMS/WhatsApp/Email notifications | MiMo-V2.6-Flash | `src/modules/messaging/**`, `src/modules/notifications/**` |
| **A7** | Administration & Moderation Specialist | Admin dashboard, business verification (KYC/GST), listing moderation, audit logs | MiMo-V2.6-Flash | `src/modules/admin/**`, `src/modules/verification/**` |
| **A8** | Monetization & Payments Specialist | Subscription tiers, featured placement billing, Razorpay integration, GST invoicing | MiMo-V2.6-Flash + independent review | `src/modules/billing/**`, `src/modules/payments/**` |
| **A9** | WordPress Migration & SEO Specialist | Data import script from live WordPress site, 301 redirect map, metadata, JSON-LD schemas | Nemotron 3 Ultra + MiMo-V2.6-Flash | `src/modules/migration/**`, `scripts/migration/**`, `src/app/sitemap.ts` |
| **A10** | QA, Accessibility, Security & Testing Specialist | Unit, integration & E2E tests, OWASP vulnerability checks, WCAG 2.1 AA audits | Nemotron 3 Ultra | `tests/**`, `cypress/**` or `playwright/**`, test scripts |
| **A11** | DevOps & Deployment Specialist | CI/CD pipelines, containerization/build optimization, environment config, health checks | MiMo-V2.6-Flash + independent review | `.github/workflows/**`, `Dockerfile`, deploy scripts |

---

## 2. Stage-by-Stage Staged Execution Workflow

```
Stage 1: A0 (Reconnaissance, Plan, Agent Registry, Contracts)
           │
           ▼
Stage 2: A1 (Database & Models) + A11 (Dev Environment, Project Scaffold, CI)
           │
           ▼
Stage 3: A2 (Design System & Primitives) + A3 (Auth, OTP & Role Permissions)
           │
           ▼
Stage 4: A4 (Business Profiles, Product/Service Listings, Categories, Search)
           │
           ▼
Stage 5: A5 (Enquiries, RFQs, Quotes) + A6 (Messaging & Notifications)
           │
           ▼
Stage 6: A7 (Admin, Verification & Moderation) + A8 (Monetization & Payments)
           │
           ▼
Stage 7: A9 (WordPress Migration & SEO Preservation)
           │
           ▼
Throughout: A10 (Test Harness, Security Checks, Regressions)
           │
           ▼
Final Stage: A0 + A10 + A11 (Integration & Production-Readiness Review)
```

---

## 3. Communication and Handoff Rules

1. **Contract First:** Before any module is implemented, its TypeScript interfaces, database schema, and API endpoints must be documented in `docs/API_CONTRACTS.md`.
2. **Branch Isolation:** Each major task branch is named `feat/a<number>-<task-name>`.
3. **No Phantom Integrations:** Sub-agents must never simulate backend functionality with static mocks on the frontend unless explicitly scoped as a visual preview.
4. **Integration Gatekeeper:** Agent A0 must review all PRs/commits for cross-module schema alignment, API compliance, and test evidence before merging to `main`.
