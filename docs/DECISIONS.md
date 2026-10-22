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

---

## ADR-005: Live PostgreSQL Activation, Adapter Precedence & Read-Path Cutover
- **Date:** 22 October 2026
- **Status:** Accepted
- **Context:** Phase 1 called for live PostgreSQL persistence without Docker on the owner machine. A native Homebrew `postgresql@17` service (:5432, role `postgres`, db `merchant_india`) was provisioned while the offline SQLite bundle (`prisma/dev.db` + `prisma/sqlite-client`) remains the zero-dependency fallback. Demo affordances (`resolveDemoSession()` demo buyer, quotations/messaging preview stores) key off `getActiveDataAdapter() === "local-fallback"`.
- **Decision:**
  1. Adapter precedence stays: `DATA_ADAPTER` explicit override → SQLite posture (file: URL, `USE_SQLITE=true`, or bundle present) → PostgreSQL. The explicit `DATA_ADAPTER` lever lets verification smokes force the live adapter without moving the bundle (and thus without disturbing the preview/demo flows).
  2. Read paths cut over first: `GET /api/categories`, `GET /api/listings`, `GET /api/listings/[id]` serve seeded PostgreSQL rows when the active adapter is postgres via `src/modules/listings/catalog-reads.ts`, with graceful degradation to the static preview catalog (reported through `meta.dataAdapter: "database" | "preview"`) instead of 500s. Write paths for RFQs/quotations/messages remain on the in-memory demo stores until the Phase-1.5 cutover.
  3. Full-text search stays in-database: a PostgreSQL-only migration (`20261022120000_fts`) adds weighted tsvector GIN indexes (title 'A' / description 'B'), plus GIN indexes on category names/business names and the `serviceAreas` array. SQLite never replays migration files (db push provisioning), which is the designed guard.
  4. The seeder (`prisma/seed.ts`) loads `.env` itself (tsx does not), honors `USE_SQLITE=true`, wipes child→parent tables before insert, and must keep 100% completion on BOTH adapters.
- **Consequences:** One identity signal drives demo vs live behavior platform-wide; the demo-store retirement in Phase 1.5+ must also retire the `ACCEPTED` RFQ tier (the DB `RFQStatus` contract collapses it into `QUOTED`, trophy state living on `quotations.status`). FTS consumers must match the weighted index expression (or add columns to it) for index-aided plans.

---

## ADR-006: RFQ/Quotation Write-Path Cutover — Award-State Mapping, Serial Decision Transactions & Delivery-Location Persistence
- **Date:** 22 October 2026
- **Status:** Accepted (Phase-1.5, Agent A5)
- **Context:** The RFQ/quotation write routes (`POST /api/rfq`, `POST|PATCH /api/quotations`) still stored lifecycle state in the in-memory demo store while the read/catalog paths already served PostgreSQL. The demo store carries an extra `ACCEPTED` RFQ tier which the DB `RFQStatus` enum (OPEN | QUOTED | CLOSED | CANCELLED) deliberately lacks (ADR-005 consequence), and the payload contract renders `deliveryCity`/`deliveryState`, which the seeded `buy_requirements` table did not persist.
- **Decision:**
  1. **Award state — keep A1's mapping, no enum migration:** `RFQStatus` stays OPEN | QUOTED | CLOSED | CANCELLED. The award lives on `quotations.status = ACCEPTED` (exactly as A1 seeded it); the payload builder (src/modules/rfq/rfq-postgres.ts) DERIVES the demo-vocabulary `ACCEPTED` RFQ tier on read (QUOTED with an accepted quotation), so `/buyer/quotes` and `/rfq/leads` render identical values in both adapters. The bid-refusal gate treats QUOTED-with-award as not-active (409 `RFQ_NOT_ACTIVE`), preserving the demo's post-award semantics. The unused-for-now `ACCEPTED`/`CANCELLED` enum extension is therefore NOT taken; `CANCELLED` maps to CLOSED only in payloads (writers never emit it).
  2. **Decision transactions:** PATCH decisions execute inside a `Serializable` interactive transaction; the double-award race aborts (P2034) as 409 `QUOTE_ALREADY_ACCEPTED` instead of a silent overwrite, and terminal transitions stay 409 `INVALID_TRANSITION`. Duplicate business bids are enforced at DB level by a partial unique index (`quotations (requirementId, sellerBusinessId) WHERE status='PENDING'` — not yet expressible in schema.prisma, defined in the migration SQL; P2002 maps to 409 `DUPLICATE_QUOTATION`).
  3. **Delivery location persistence:** one migration (`20261022150000_buy_requirement_delivery_location`) adds `buy_requirements.deliveryCity` / `deliveryState` (defaults "Pan-India" / "All India", mirroring the demo POST fallbacks); `prisma/seed.ts` hydrates exact values so reseeds keep value-parity, and the two seeded rows were backfilled to New Delhi/Delhi after `migrate deploy` (seed counts untouched).
  4. **Session identity & responses:** in postgres mode the HMAC `mo_session` session (`verifySessionToken`) is the buyer identity — `BuyRequirement.buyerId === sessionUser.id` is the ownership contract for the PATCH ladder (400 → 401 → 404 → 403 → 409). Cookie-less RFQ posting returns 401 UNAUTHORIZED in postgres mode (registered-buyer gate; the demo-buyer fallback remains local-fallback-only), while quotation POST stays session-optional with identity resolution `sellerBusinessId → session business → business-name match → 400` (never a fabricated foreign key). Envelopes, payload shapes and meta semantics (DB counts vs store counts) are identical across adapters; GET failures degrade to the demo feed, write failures fail closed with the same SERVER_ERROR envelope.
  5. **Notifications:** `notifyRfqMatch` / `notifyQuotationReceived` / `notifyQuotationDecision` fire in both adapters with real DB ids (`usr_*` / `biz-*`); the notification log stays in-memory (A6 scope). The A6 test battery is pinned to `local-fallback` (same pattern as the 6c–6g quotation battery) so suite runs never write probe rows into the live tables.
- **Consequences:** No `RFQStatus` enum churn and zero risk to A1's seeded data; award state is join-derivable and transactionally single-source. Messaging writes remain the open Phase-1.5 item. The partial unique index must be preserved manually across future schema regenerations until schema.prisma expresses partial indexes.

## ADR-007: Messaging Write-Path Cutover — Participant-Keyed Conversations, Sender Identity & the Persistent Notification Log
- **Date:** 22 October 2026
- **Status:** Accepted (Phase-1.5, Agent A6)
- **Context:** `GET/POST /api/messages` (thread board, single-thread reads, `?with=Supplier+Name` lazy resume, sends) still ran on the in-memory demo store while RFQ/quotation writes were already PostgreSQL-backed (ADR-006). The demo store keys threads by partner name strings, and the notification engine keeps an in-memory log — neither survived a process restart, and unauthorized-read guarantees needed real server-side participant checks.
- **Decision:**
  1. **Conversation identity — keyed by participants, not names:** every persisted thread is the unique tuple `conversations (buyerUserId, sellerBusinessId, subject)` (composite unique + index in migration `20261022180000_messaging_conversation_keys_and_notifications`). The BUYER side is always the session user id (`usr-*`); the SELLER side is always a real BusinessProfile id (acme's is `acme-textiles`, Bharat's is `biz-bharat-fasteners` — ids are NOT uniformly `biz-` prefixed, matching A1's seed). `subject` stores the item context and `@default("")`.
  2. **Subject normalization:** the generic context label "Direct Inquiry" normalizes to the EMPTY subject in the persisted key. `?with=Supplier+Name` resume rows and page POSTs carrying `item="Direct Inquiry"` therefore converge onto ONE canonical thread instead of forking `(buyer, business, "Direct Inquiry")` next to `(buyer, business, "")`. Subject strings must also be consistent across entry points or the same logical thread splits.
  3. **Message sender identity:** senders always reference REAL users — the buyer posts as the session user (`messages.senderId === buyerUserId`, display `senderName` = user fullName), the supplier posts as the business owner's user id (display `senderName` = businessName, the demo store's supplier-bubble parity). `senderName` is a denormalized display label; display-name truth stays in `users.fullName`/`business_profiles.businessName`.
  4. **Persistent notification log:** the new `notifications` table mirrors the engine log. `recipientId` is deliberately NOT a foreign key — it is a MAILBOX key where real sessions are `usr-*`, supplier inboxes `biz-*`, and service/demo mailboxes are `partner:<name>` / `guest-user`; referential integrity must not depend on demo identities. `dedupeKey` is UNIQUE so duplicate event replays can never insert a second row (P2002 → silent skip). The in-memory engine remains producer-of-record for fan-out (providers, channels); DB persistence is fire-and-forget (`persistPostgresNotification`) — unreachable PostgreSQL logs the failure once and silences until recovery, meanwhile every read degrades gracefully to the in-memory feed (never a 500).
  5. **Session & privacy posture (postgres mode):** posting requires a session (`POST` without a cookie → 401 UNAUTHORIZED — registered-account gate, mirroring ADR-006's RFQ posture) and the session user must still exist in `users` (stalecookie → 401; the sender FK must bind a real row). GET board is anonymous-readable as 200 `{success:true, data:[]}` (no thread PRESENCE leaks; the PWA shell stays stable); a single-thread read demands the 401 (no session) → 403 (non-participant) → 404 (unknown id/subject) ladder enforced server-side via `isConversationParticipant`.
  6. **Seed parity & unread semantics:** `prisma/seed.ts` hydrates the demo threads th-1…th-4 (6 messages) as REAL rows under this convention (partner supply businesses matched by name; buyer lines under `usr_buyer_delhi`), reading `conversations.lastMessagePreview/lastMessageAt` for the thread board; the notifications table is wiped on reseed (it is a runtime log, not seed state). Unread badges for partner/mailbox feeds count `notifications WHERE read=false` for the resolved DB id, and PATCH mark-all-read persists read-state on rows.
  7. **Realtime parity:** SSE keeps the exact demo wire contract (ready handshake, `message.created` events, heartbeats) and now publishes from DB-backed sends; the event payload is the same MessageItem shape (including `conversationId`) in both adapters.
- **Consequences:** Threads survive restarts and are accessible to both sides of the canonical key (buyer-updated comment: seller replies resolve `conversationBuyerId` from the persisted row, never from the caller's page). The in-memory mirror keeps previews byte-compatible for `local-fallback`. Next open Phase-1.5 items are none — messaging PWA push subscriptions/admin channel toggles remain Phase-2 scope (the engine's channel adapters already refuse paid SMS/WhatsApp without credentials).
