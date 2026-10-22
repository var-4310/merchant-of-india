# ARCHITECTURAL DECISION RECORDS (ADR) — MERCHANT OF INDIA

## ADR-001: Architecture Model — Modular Monolith over Microservices
- **Date:** October 2026
- **Status:** Accepted
- **Context:** The blueprint requires building a nationwide B2B/B2C marketplace while keeping initial infrastructure and management low-cost for an owner operating on a MacBook Air M1 with 8GB RAM.
- **Decision:** Build as a single modular Next.js monolith with clean domain boundaries in `src/modules/*`.
- **Consequences:** Low operational complexity, zero network latency between services, shared types, single deployment target, easy local development.

---

## ADR-002: B2B/B2C Marketplace Workflow — No Central Cart/Checkout for Merchandise
- **Date:** October 2026
- **Status:** Accepted
- **Context:** Unlike standard B2C e-commerce (e.g. Amazon/Flipkart), Merchant of India connects suppliers with buyers for direct negotiation and quotation fulfillment.
- **Decision:** Do not build a buyer-seller cart or product checkout system. Payment infrastructure is reserved strictly for platform monetization (subscriptions, lead credits, featured listings, verification fees).
- **Consequences:** Simplifies compliance, removes payment gateway escrow/holding liabilities, aligns directly with non-negotiable rule #2.

---

## ADR-003: Database Engine & ORM — PostgreSQL with Prisma
- **Date:** October 2026
- **Status:** Accepted
- **Context:** The system requires structured relational entities (Users, Businesses, Listings, RFQs, Quotes, Reviews, Audit Logs) and full-text search capability.
- **Decision:** Use PostgreSQL with Prisma ORM. PostgreSQL handles full-text search without requiring Elasticsearch/OpenSearch clusters initially.
- **Consequences:** High reliability, automated type-safe queries, zero external cluster costs.

---

## ADR-004: Phone OTP First Authentication with Dual Role Capability
- **Date:** October 2026
- **Status:** Accepted
- **Context:** In India, phone number verification via OTP is the standard trusted authentication method. Users should not need separate logins to buy and sell.
- **Decision:** Mobile number + OTP verification as primary authentication. Every user starts as a registered user/buyer and can seamlessly toggle/activate a seller business profile.
- **Consequences:** High conversion, reduced user friction, single profile management.
