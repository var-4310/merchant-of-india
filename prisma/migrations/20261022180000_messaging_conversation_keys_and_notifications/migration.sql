/*
  [Phase-1.5 messaging write cutover — Agent A6 (ADR-007)]

  1. `conversations` becomes participant-keyed: (buyerUserId, sellerBusinessId,
     subject). The table is currently empty on pre-cutover databases, so the
     new NOT NULL participants backfill without data loss.
  2. NEW TABLE `notifications` — the A6 notification engine's PostgreSQL log
     (in-memory engine keeps mirroring + falls back gracefully).
*/

-- AlterTable: participant keys + thread bookkeeping
ALTER TABLE "conversations" ADD COLUMN "buyerUserId" TEXT NOT NULL;
ALTER TABLE "conversations" ADD COLUMN "sellerBusinessId" TEXT NOT NULL;
ALTER TABLE "conversations" ADD COLUMN "subject" TEXT DEFAULT '';
ALTER TABLE "conversations" ADD COLUMN "lastMessagePreview" TEXT DEFAULT '';
ALTER TABLE "conversations" ADD COLUMN "lastMessageAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

-- AlterTable: message sender display label (denormalized, store-shape parity)
ALTER TABLE "messages" ADD COLUMN "senderName" TEXT DEFAULT '';

-- CreateIndex: canonical conversation key (ADR-007)
CREATE UNIQUE INDEX "conversations_buyerUserId_sellerBusinessId_subject_key" ON "conversations"("buyerUserId", "sellerBusinessId", "subject");

-- CreateIndex: participant lookups for thread listing
CREATE INDEX "conversations_buyerUserId_lastMessageAt_idx" ON "conversations"("buyerUserId", "lastMessageAt");
CREATE INDEX "conversations_sellerBusinessId_idx" ON "conversations"("sellerBusinessId");

-- AddForeignKey: participants
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_sellerBusinessId_fkey" FOREIGN KEY ("sellerBusinessId") REFERENCES "business_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable: notification log
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "recipientKind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "channels" JSONB DEFAULT '[]',
    "delivery" JSONB DEFAULT '[]',
    "meta" JSONB,
    "read" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: idempotency (duplicate replays share one row)
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

-- CreateIndex: mailbox feed reads (list + unread counts)
CREATE INDEX "notifications_recipientId_createdAt_idx" ON "notifications"("recipientId", "createdAt");
CREATE INDEX "notifications_recipientId_read_idx" ON "notifications"("recipientId", "read");
