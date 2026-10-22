/**
 * [A6 / Phase 5] Marketplace notification engine.
 *
 * One producer API (`enqueueNotification`) + domain trigger functions that the
 * RFQ / quotation / messaging flows call. Every notification:
 *   1. is idempotent — duplicate `dedupeKey`s are suppressed (no double
 *      in-app rows, no double SMS), so retried events never spam recipients;
 *   2. is recorded in-app first (IN_MEMORY_NOTIFICATIONS — the in-memory
 *      adapter mirroring the future Postgres `notifications` table);
 *   3. then dispatches across enabled external channel adapters (SMS today via
 *      src/lib/sms.ts; Email / WhatsApp / PWA-push adapters attach the same
 *      way — see CHANNEL_ROADMAP);
 *   4. respects both per-recipient opt-outs (preferences) and administrator
 *      global channel gates before any external dispatch.
 *
 * Recipient identity keys:
 *   - `usr_*`           — a session user id (buyers, admins)
 *   - `guest-user`      — anonymous buyer-side inbox (no session)
 *   - `biz-*`           — a seller business id (from listing/business store)
 *   - `partner:<name>`  — the seller side of a conversation thread (no stable
 *                          business id yet in the conversation store)
 */

import { SEED_LISTINGS } from "@/data/listings";
import type { BuyRequirementItem, MessageItem, QuotationItem } from "@/data/rfq/store";
import { DEMO_PREVIEW_BUYER_ID } from "@/lib/auth/demo-session";
import { getActiveDataAdapter, prisma } from "@/lib/db";
import { dispatchSms } from "@/lib/sms";
import type { Prisma } from "@prisma/client";

export type NotificationChannel = "IN_APP" | "SMS" | "EMAIL" | "PWA_PUSH" | "WHATSAPP";

export type NotificationEventType =
  | "RFQ_MATCH"
  | "QUOTATION_RECEIVED"
  | "QUOTATION_DECISION"
  | "MESSAGE_NEW";

export type NotificationRecipientKind = "USER" | "BUSINESS" | "PARTNER";

export interface NotificationDeliveryAttempt {
  channel: NotificationChannel;
  /** recorded | queued-mock | refused | sent | skipped (no contact / adapter) */
  status: string;
  ok: boolean;
  provider?: string;
  reason?: string;
}

export interface NotificationMeta {
  actorId?: string;
  rfqId?: string;
  quotationId?: string;
  requirementTitle?: string;
  conversationId?: string;
  messageId?: string;
  businessId?: string;
  vendorName?: string;
  [key: string]: string | number | boolean | null | undefined;
}

export interface NotificationRecord {
  id: string;
  /** Idempotency key — retries/duplicates of the same event produce one row. */
  dedupeKey: string;
  eventType: NotificationEventType;
  recipientId: string;
  recipientKind: NotificationRecipientKind;
  title: string;
  body: string;
  /** Channels that were selected for dispatch (after preference/gate filtering). */
  channels: NotificationChannel[];
  /** Per-channel delivery bookkeeping incl. mock/refused/skipped outcomes. */
  delivery: NotificationDeliveryAttempt[];
  meta: NotificationMeta;
  read: boolean;
  createdAt: string;
}

export interface NotificationInput {
  dedupeKey: string;
  eventType: NotificationEventType;
  recipientId: string;
  recipientKind: NotificationRecipientKind;
  title: string;
  body: string;
  channels?: NotificationChannel[];
  meta?: NotificationMeta;
}

/** In-memory adapter store backing GET /api/notifications until Postgres lands. */
export const IN_MEMORY_NOTIFICATIONS: NotificationRecord[] = [];

/* -------------------------------------------------------------------------- */
/* PostgreSQL notification log (Phase-1.5 — A6 mirror, ADR-007)                */
/* -------------------------------------------------------------------------- */

/**
 * [Phase-1.5 write cutover] When the postgres adapter is active, every
 * notification is ALSO persisted into the `notifications` table so reads,
 * unread counts and mark-read survive process restarts. The in-memory engine
 * stays the producer-of-record (dispatch bookkeeping mirrors the future
 * multi-consumer queue); the DB write is fire-and-forget:
 *   - duplicate replays hit the dedupeKey UNIQUE index → skipped silently
 *     (P2002), so retried events never double-store;
 *   - unreachable PostgreSQL degrades gracefully (skip-when-unreachable
 *     semantics — suite/CI runs without a DB never fail the triggering flow);
 *   - provider/DB failures are logged for monitoring, never thrown.
 */
let dbUnreachableLogged = false;

export async function persistPostgresNotification(record: NotificationRecord): Promise<void> {
  if (getActiveDataAdapter() !== "postgres") return;
  try {
    await prisma.notification.create({
      data: {
        id: record.id,
        dedupeKey: record.dedupeKey,
        eventType: record.eventType,
        recipientId: record.recipientId,
        recipientKind: record.recipientKind,
        title: record.title,
        body: record.body,
        channels: record.channels as unknown as Prisma.InputJsonValue,
        delivery: record.delivery as unknown as Prisma.InputJsonValue,
        meta:
          record.meta && Object.keys(record.meta).length > 0
            ? (record.meta as Prisma.InputJsonValue)
            : undefined,
        read: record.read,
        createdAt: new Date(record.createdAt),
      },
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: string }).code)
        : undefined;
    if (code === "P2002") {
      // Duplicate replay — the dedupe key row already exists, nothing to store.
      dbUnreachableLogged = false;
      return;
    }
    // Skip-when-unreachable (contract with the test battery + graceful ops):
    // log once per outage burst instead of spamming for every notification.
    if (!dbUnreachableLogged) {
      dbUnreachableLogged = true;
      console.error("[notifications:postgres] notification log write failed (further identical failures silenced until recovery):", String(error).slice(0, 200));
    } else {
      console.error("[notifications:postgres] notification log write failed:", code || "(no code)");
    }
  }
}

interface NotificationRow {
  id: string;
  dedupeKey: string;
  eventType: string;
  recipientId: string;
  recipientKind: string;
  title: string;
  body: string;
  channels: unknown;
  delivery: unknown;
  meta: unknown;
  read: boolean;
  createdAt: Date;
}

/** DB row -> NotificationRecord shape (identical external contract both adapters). */
function notificationRowToRecord(row: NotificationRow): NotificationRecord {
  return {
    id: row.id,
    dedupeKey: row.dedupeKey,
    eventType: row.eventType as NotificationEventType,
    recipientId: row.recipientId,
    recipientKind: row.recipientKind as NotificationRecipientKind,
    title: row.title,
    body: row.body,
    channels: Array.isArray(row.channels) ? (row.channels as NotificationChannel[]) : [],
    delivery: Array.isArray(row.delivery)
      ? (row.delivery as NotificationDeliveryAttempt[])
      : [],
    meta: (row.meta ?? {}) as NotificationMeta,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  };
}

const NOTIFICATION_ROW_ORDER = { createdAt: "desc" } as const;

export async function listPostgresNotifications(
  recipientIds: string | string[],
  limit = 30
): Promise<NotificationRecord[]> {
  const rows = await prisma.notification.findMany({
    where: { recipientId: { in: recipientIdList(recipientIds) } },
    orderBy: NOTIFICATION_ROW_ORDER,
    take: limit,
  });
  return rows.map((row) => notificationRowToRecord(row));
}

export async function getPostgresUnreadCount(recipientIds: string | string[]): Promise<number> {
  return prisma.notification.count({
    where: { recipientId: { in: recipientIdList(recipientIds) }, read: false },
  });
}

/** Marks notifications read in the DB; ids omitted => mark everything for the person. */
export async function markPostgresNotificationsRead(
  recipientIds: string | string[],
  ids?: string[]
): Promise<number> {
  const where: Prisma.NotificationWhereInput = {
    recipientId: { in: recipientIdList(recipientIds) },
    read: false,
  };
  if (ids && ids.length > 0) where.id = { in: ids };
  const result = await prisma.notification.updateMany({ where, data: { read: true } });
  // Keep the in-process mirror honest so cross-adapter reads never disagree.
  markNotificationsRead(recipientIds, ids);
  return result.count;
}

let notificationSeq = 0;

function nextNotificationId(): string {
  notificationSeq += 1;
  return `ntf-${Date.now().toString(36)}-${notificationSeq.toString(36)}`;
}

/* -------------------------------------------------------------------------- */
/* Channel gates: administrator global controls + per-recipient preferences    */
/* -------------------------------------------------------------------------- */

/**
 * `SMS: true` is safe because the SMS adapter is the mock/test adapter while
 * no paid gateway is wired in (src/lib/sms.ts refuses unconfigured live sends).
 * Admin kill-switch semantics: flipping a channel off here suppresses that
 * channel for every recipient until re-enabled.
 */
const CHANNEL_GATE = new Map<NotificationChannel, boolean>([
  ["IN_APP", true],
  ["SMS", true],
  ["EMAIL", false],
  ["PWA_PUSH", false],
  ["WHATSAPP", false],
]);

export function setChannelEnabled(channel: NotificationChannel, enabled: boolean): void {
  CHANNEL_GATE.set(channel, enabled);
}

export function getChannelEnabled(channel: NotificationChannel): boolean {
  return CHANNEL_GATE.get(channel) ?? false;
}

/** Per-recipient opt-out map: recipientId -> channels they accept. */
const RECIPIENT_PREFERENCES = new Map<string, Set<NotificationChannel>>();

/** Updates a recipient's channel opt-out/consent. */
export function setRecipientPreference(
  recipientId: string,
  channel: NotificationChannel,
  enabled: boolean
): void {
  let prefs = RECIPIENT_PREFERENCES.get(recipientId);
  if (!prefs) {
    prefs = new Set<NotificationChannel>(["IN_APP", "SMS"]);
    RECIPIENT_PREFERENCES.set(recipientId, prefs);
  }
  if (enabled) {
    prefs.add(channel);
  } else {
    prefs.delete(channel);
  }
}

export function getRecipientPreferences(recipientId: string): Set<NotificationChannel> {
  return RECIPIENT_PREFERENCES.get(recipientId) ?? new Set<NotificationChannel>(["IN_APP", "SMS"]);
}

/**
 * IN_APP is the platform-of-record channel and cannot be opted out (matches
 * docs/ARCHITECTURE.md consent posture for paid external channels only).
 */
function resolveDispatchableChannels(
  recipientId: string,
  requested: NotificationChannel[]
): NotificationChannel[] {
  return requested.filter((channel) => {
    if (!getChannelEnabled(channel)) return false;
    if (channel === "IN_APP") return true;
    return getRecipientPreferences(recipientId).has(channel);
  });
}

/* -------------------------------------------------------------------------- */
/* Contact resolution helpers (best-effort, demo adapter)                     */
/* -------------------------------------------------------------------------- */

const phoneByBusiness = new Map<string, string>();
for (const listing of SEED_LISTINGS) {
  if (listing.sellerContact?.phone && !phoneByBusiness.has(listing.businessId)) {
    phoneByBusiness.set(listing.businessId, listing.sellerContact.phone);
  }
}

function lookupBusinessPhone(businessId: string): string | undefined {
  return phoneByBusiness.get(businessId);
}

function lookupBusinessIdByName(name: string): { id: string; phone?: string } | undefined {
  const needle = name.trim().toLowerCase();
  const listing = SEED_LISTINGS.find(
    (l) => l.businessName.toLowerCase() === needle || needle.includes(l.businessName.toLowerCase())
  );
  if (!listing) return undefined;
  return { id: listing.businessId, phone: lookupBusinessPhone(listing.businessId) };
}

/* -------------------------------------------------------------------------- */
/* Core producer                                                              */
/* -------------------------------------------------------------------------- */

const BODY_MAX_CHARS = 180;

function createRecord(input: NotificationInput): NotificationRecord {
  return {
    id: nextNotificationId(),
    dedupeKey: input.dedupeKey,
    eventType: input.eventType,
    recipientId: input.recipientId,
    recipientKind: input.recipientKind,
    title: input.title,
    body: input.body.length > BODY_MAX_CHARS ? `${input.body.slice(0, BODY_MAX_CHARS - 1)}…` : input.body,
    channels: [],
    delivery: [],
    meta: input.meta ?? {},
    read: false,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Persists a notification and dispatches its enabled channels. Duplicate
 * invocations with the same `dedupeKey` return the already-stored record
 * without touching channel dispatch ("duplicate events do not create
 * unintended duplicate notifications"). Failures inside channel adapters are
 * captured into the record's delivery log and never break the business flow
 * that triggered the notification.
 */
export function enqueueNotification(input: NotificationInput): NotificationRecord {
  const existing = IN_MEMORY_NOTIFICATIONS.find((n) => n.dedupeKey === input.dedupeKey);
  if (existing) {
    console.info("[notifications:dedupe]", input.dedupeKey, existing.id);
    return existing;
  }

  const record = createRecord(input);
  IN_MEMORY_NOTIFICATIONS.unshift(record);

  const dispatchable = resolveDispatchableChannels(input.recipientId, input.channels ?? ["IN_APP"]);
  record.channels = dispatchable;

  for (const channel of dispatchable) {
    if (channel === "IN_APP") {
      record.delivery.push({ channel, status: "recorded", ok: true, provider: "in-app" });
      continue;
    }
    if (channel === "SMS") {
      const to = resolveRecipientPhone(record);
      if (!to) {
        record.delivery.push({ channel, status: "skipped", ok: false, reason: "no phone on file" });
        continue;
      }
      // Deliberately synchronous + non-blocking: SMS dispatch failure must
      // never break the RFQ/quotation/chat flow that triggered it.
      void dispatchSms({
        to,
        body: `[Merchant of India] ${record.title} — ${record.body}`,
        reference: record.dedupeKey,
        meta: {
          notificationId: record.id,
          eventType: record.eventType,
          recipientId: record.recipientId,
        },
      }).then((result) => {
        record.delivery.push({
          channel: "SMS",
          status: result.mode === "mock" ? "queued-mock" : result.ok ? "sent" : result.mode,
          ok: result.ok,
          provider: result.provider,
          reason: result.reason,
        });
      });
      continue;
    }
    // EMAIL / PWA_PUSH / WHATSAPP adapters — attached in later phases via the
    // same provider-adapter pattern as src/lib/sms.ts (see CHANNEL_ROADMAP).
    record.delivery.push({ channel, status: "skipped", ok: false, reason: "no adapter yet" });
  }

  // [Phase-1.5] Postgres mirror: the in-memory adapter remains the producer;
  // the notifications table additionally persists the record when the active
  // adapter is postgres (fire-and-forget; dedupe + offline-skip inside).
  void persistPostgresNotification(record);

  return record;
}

function resolveRecipientPhone(record: NotificationRecord): string | undefined {
  if (record.recipientKind === "BUSINESS") {
    return lookupBusinessPhone(record.meta.businessId ?? "") ?? undefined;
  }
  if (record.recipientKind === "USER") {
    // Buyer-side users: RFQ owners carry a phone straight on the requirement.
    return typeof record.meta.buyerPhone === "string" && record.meta.buyerPhone
      ? record.meta.buyerPhone
      : undefined;
  }
  return undefined;
}

/* -------------------------------------------------------------------------- */
/* Queries                                                                    */
/* -------------------------------------------------------------------------- */

function recipientIdList(recipientIds: string | string[]): string[] {
  return Array.isArray(recipientIds) ? recipientIds : [recipientIds];
}

export function listNotifications(recipientIds: string | string[], limit = 30): NotificationRecord[] {
  const ids = recipientIdList(recipientIds);
  return IN_MEMORY_NOTIFICATIONS.filter((n) => ids.includes(n.recipientId))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(0, limit);
}

export function getUnreadCount(recipientIds: string | string[]): number {
  const ids = recipientIdList(recipientIds);
  return IN_MEMORY_NOTIFICATIONS.filter(
    (n) => ids.includes(n.recipientId) && !n.read
  ).length;
}

/** Marks notifications read; ids omitted => mark everything for the person. */
export function markNotificationsRead(
  recipientIds: string | string[],
  ids?: string[]
): number {
  const recipientList = recipientIdList(recipientIds);
  let marked = 0;
  for (const n of IN_MEMORY_NOTIFICATIONS) {
    if (!recipientList.includes(n.recipientId) || n.read) continue;
    if (ids && ids.length > 0 && !ids.includes(n.id)) continue;
    n.read = true;
    marked += 1;
  }
  return marked;
}

/* -------------------------------------------------------------------------- */
/* Seller matching — categories a seller's catalog covers                     */
/* -------------------------------------------------------------------------- */

export interface MatchedSellerBusiness {
  businessId: string;
  businessName: string;
  phone?: string;
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * Category match for the "New buy requirement matches your catalog" trigger.
 * A seller business matches when any of its listings carries the same
 * categorySlug, or its category name slugifies to the buyer's category name.
 */
export function findCategorySellerBusinesses(
  categorySlug: string,
  categoryName?: string
): MatchedSellerBusiness[] {
  const wantedSlugs = new Set<string>([categorySlug.trim().toLowerCase()]);
  if (categoryName && categoryName.trim()) {
    wantedSlugs.add(slugify(categoryName));
  }
  const matches = new Map<string, MatchedSellerBusiness>();
  for (const listing of SEED_LISTINGS) {
    const listingSlug = listing.categorySlug.trim().toLowerCase();
    const listingNameSlug = slugify(listing.categoryName);
    const hit = wantedSlugs.has(listingSlug) || wantedSlugs.has(listingNameSlug);
    if (!hit || matches.has(listing.businessId)) continue;
    matches.set(listing.businessId, {
      businessId: listing.businessId,
      businessName: listing.businessName,
      phone: phoneByBusiness.get(listing.businessId),
    });
  }
  return [...matches.values()];
}

/* -------------------------------------------------------------------------- */
/* Domain triggers (wired into the API routes)                                */
/* -------------------------------------------------------------------------- */

const SMS_ACTIVE_CHANNELS: NotificationChannel[] = ["IN_APP", "SMS"];
const IN_APP_ONLY: NotificationChannel[] = ["IN_APP"];

/**
 * RFQ created → notify every category-matched seller business.
 * Trigger source: POST /api/rfq.
 */
export function notifyRfqMatch(rfq: BuyRequirementItem): NotificationRecord[] {
  const sellers = findCategorySellerBusinesses(rfq.categorySlug, rfq.categoryName);
  return sellers
    .filter((seller) => seller.businessId)
    .map((seller) =>
      enqueueNotification({
        dedupeKey: `rfq-match:${rfq.id}:${seller.businessId}`,
        eventType: "RFQ_MATCH",
        recipientId: seller.businessId,
        recipientKind: "BUSINESS",
        title: "New buy requirement matches your catalog",
        body: `${rfq.buyerName} needs ${rfq.quantity} ${rfq.unit} — ${rfq.title} (deliver to ${rfq.deliveryCity}, ${rfq.deliveryState}).`,
        channels: SMS_ACTIVE_CHANNELS,
        meta: {
          rfqId: rfq.id,
          requirementTitle: rfq.title,
          businessId: seller.businessId,
          vendorName: seller.businessName,
          actorId: rfq.buyerId,
        },
      })
    );
}

/**
 * Quotation submitted → notify the RFQ owner (buyer) that a bid arrived.
 * Trigger source: POST /api/quotations.
 */
export function notifyQuotationReceived(quote: QuotationItem, rfq?: BuyRequirementItem): NotificationRecord {
  const buyerId = rfq?.buyerId || quote.requirementId;
  const total = `₹${quote.totalAmount.toLocaleString("en-IN")}`;
  return enqueueNotification({
    dedupeKey: `quotation-received:${quote.id}`,
    eventType: "QUOTATION_RECEIVED",
    recipientId: buyerId,
    recipientKind: "USER",
    title: "New quotation received",
    body: `${quote.sellerBusinessName} bid ${total} (incl. ${quote.gstRate}% GST) for ${
      rfq?.title || quote.requirementId
    }. Valid until ${quote.validUntil}.`,
    channels: rfq?.buyerPhone ? SMS_ACTIVE_CHANNELS : IN_APP_ONLY,
    meta: {
      quotationId: quote.id,
      rfqId: quote.requirementId,
      requirementTitle: rfq?.title,
      actorId: quote.sellerBusinessId,
      buyerPhone: rfq?.buyerPhone,
      businessId: quote.sellerBusinessId,
      vendorName: quote.sellerBusinessName,
    },
  });
}

/**
 * Quotation decision (ACCEPTED/REJECTED) → notify the seller business.
 * Trigger source: PATCH /api/quotations.
 */
export function notifyQuotationDecision(
  quote: QuotationItem,
  rfq?: BuyRequirementItem
): NotificationRecord {
  const accepted = quote.status === "ACCEPTED";
  const winnerId = lookupBusinessIdByName(quote.sellerBusinessName)?.id || quote.sellerBusinessId;
  const recipientId = accepted ? winnerId : quote.sellerBusinessId;
  const decisionPhone = lookupBusinessPhone(recipientId);
  const meta: NotificationMeta = {
    quotationId: quote.id,
    rfqId: quote.requirementId,
    requirementTitle: rfq?.title,
    actorId: rfq?.buyerId,
    businessId: recipientId,
    vendorName: quote.sellerBusinessName,
  };
  if (accepted) {
    meta.buyerPhone = rfq?.buyerPhone;
  }
  return enqueueNotification({
    dedupeKey: `quotation-decision:${quote.id}:${quote.status.toLowerCase()}`,
    eventType: "QUOTATION_DECISION",
    recipientId,
    recipientKind: "BUSINESS",
    title: accepted ? "Your quotation was accepted" : "Quotation decision update",
    body: accepted
      ? `${rfq?.buyerName || "The buyer"} awarded "${rfq?.title || quote.requirementId}" to ${
          quote.sellerBusinessName
        } — invoice total ₹${quote.totalAmount.toLocaleString("en-IN")} (incl. GST).`
      : `Your bid for "${rfq?.title || quote.requirementId}" was not selected this time.`,
    channels: decisionPhone ? SMS_ACTIVE_CHANNELS : IN_APP_ONLY,
    meta,
  });
}

/* -------------------------------------------------------------------------- */
/* New message triggers                                                       */
/* -------------------------------------------------------------------------- */

/**
 * conversationId -> buyer-side recipient id. Updated whenever a buyer
 * (i.e. someone other than the thread partner) posts a message — this lets a
 * later supplier reply notify the right buyer once real accounts exist.
 */
const conversationBuyerRecipients = new Map<string, string>();

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

export interface NotifyMessageContext {
  conversationId: string;
  /** The supplier/business side of the thread. */
  partner: string;
  viewerId?: string;
  /** Canonical DB participants (ADR-007, postgres mode). When supplied they
   * replace name-alias mailboxes with the real `usr-*`/`biz-*` ids so DB
   * notification rows address durable inboxes instead of thread-local keys. */
  partnerBusinessId?: string;
  conversationBuyerId?: string;
  /** Posting side resolved from the persisted conversation row. */
  senderSide?: "BUYER" | "SELLER" | "OTHER";
}

/**
 * Direct message posted → notify the other party:
 *   - buyer posts  → notify the seller partner mailbox (`biz-*` id when the
 *                    canonical participants are known (ADR-007), otherwise
 *                    the legacy `partner:<name>` service mailbox)
 *   - seller posts → notify the buyer user recorded for that conversation
 *                    (conversation row owner in postgres mode; falls back to
 *                    the demo buyer while the in-memory adapter is active,
 *                    otherwise the guest inbox)
 * Trigger source: POST /api/messages.
 */
export function notifyNewMessage(message: MessageItem, context: NotifyMessageContext): NotificationRecord {
  const { conversationId, partner } = context;
  const partnerKey = `partner:${normalizeName(partner)}`;
  const senderIsPartner =
    context.senderSide === "SELLER" ||
    (context.senderSide === undefined &&
      normalizeName(message.senderName) === normalizeName(partner));

  // Buyer-side post: record the conversation's buyer recipient for replies.
  if (!senderIsPartner && context.viewerId) {
    conversationBuyerRecipients.set(conversationId, context.viewerId);
  } else if (senderIsPartner && context.conversationBuyerId) {
    // Canonical owner from the persisted thread row (postgres mode).
    conversationBuyerRecipients.set(conversationId, context.conversationBuyerId);
  }

  const preview = message.content.length > 120 ? `${message.content.slice(0, 119)}…` : message.content;

  if (senderIsPartner) {
    // Supplier reply → the buyer side.
    const buyerId =
      context.conversationBuyerId ||
      conversationBuyerRecipients.get(conversationId) ||
      (getActiveDataAdapter() === "local-fallback" ? DEMO_PREVIEW_BUYER_ID : "guest-user");
    return enqueueNotification({
      dedupeKey: `message:${message.id}:${buyerId}`,
      eventType: "MESSAGE_NEW",
      recipientId: buyerId,
      recipientKind: "USER",
      title: `New message from ${partner}`,
      body: preview,
      channels: IN_APP_ONLY,
      meta: { conversationId, messageId: message.id, vendorName: partner, actorId: message.senderId },
    });
  }

  // Buyer/side party wrote → the seller partner mailbox. Real `biz-*` ids win
  // whenever the canonical conversation participants are known (postgres
  // mode); the `partner:<name>` service mailbox stays the local-fallback key.
  const recipientId = context.partnerBusinessId || partnerKey;
  return enqueueNotification({
    dedupeKey: `message:${message.id}:${recipientId}`,
    eventType: "MESSAGE_NEW",
    recipientId,
    recipientKind: context.partnerBusinessId ? "BUSINESS" : "PARTNER",
    title: `New message from ${message.senderName || "a buyer"}`,
    body: preview,
    channels: SMS_ACTIVE_CHANNELS,
    meta: {
      conversationId,
      messageId: message.id,
      vendorName: partner,
      actorId: message.senderId,
      businessId: context.partnerBusinessId,
    },
  });
}

/** Companion hook for the messages POST route: remembers the buyer recipient. */
export function trackConversationBuyerRecipient(conversationId: string, buyerId: string): void {
  if (conversationId && buyerId) {
    conversationBuyerRecipients.set(conversationId, buyerId);
  }
}

export function getConversationBuyerRecipient(conversationId: string): string | undefined {
  return conversationBuyerRecipients.get(conversationId);
}
