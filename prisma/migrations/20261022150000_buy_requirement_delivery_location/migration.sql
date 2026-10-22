-- Phase-1.5 write-path cutover for RFQs & quotations — Agent A5 (22 October 2026).
--
-- 1. buy_requirements gains the delivery-location columns required by the RFQ
--    route payload contract (BuyRequirementItem renders deliveryCity +
--    deliveryState on /rfq/leads and /buyer/quotes). Defaults mirror the demo
--    store's POST fallbacks, and prisma/seed.ts hydrates exact values for the
--    seeded rows so the PostgreSQL feed stays value-parity with the preview.
--
-- 2. quotations gains a PostgreSQL partial unique index enforcing the
--    "one active (PENDING) bid per business per requirement" duplicate-guard at
--    the database level. Concurrent duplicate submissions lose the insert race
--    with a unique-violation (P2002) which the quotation write service maps to
--    the preserved 409 DUPLICATE_QUOTATION contract code.
--
--    NOTE: partial/filtered indexes are not yet expressible in schema.prisma —
--    this object lives here only. Future `prisma migrate dev` diffs will not
--    reset for it; document any future schema regeneration by replaying this
--    statement (or adopting a full @@unique once RETENTION of historical
--    REJECTED re-bids is decided differently).

ALTER TABLE "buy_requirements"
    ADD COLUMN IF NOT EXISTS "deliveryCity"  TEXT NOT NULL DEFAULT 'Pan-India',
    ADD COLUMN IF NOT EXISTS "deliveryState" TEXT NOT NULL DEFAULT 'All India';

CREATE UNIQUE INDEX IF NOT EXISTS "quotations_requirement_seller_pending_key"
    ON "quotations" ("requirementId", "sellerBusinessId")
    WHERE "status" = 'PENDING';
