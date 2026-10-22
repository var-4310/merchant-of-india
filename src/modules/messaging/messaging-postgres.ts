import { prisma } from "@/lib/db";
import type { ConversationThreadItem, MessageItem } from "@/data/rfq/store";
import type { SessionUser } from "@/lib/auth/session";

/**
 * [Phase-1.5 write cutover — Agent A6]
 *
 * PostgreSQL-backed persistence layer for the messaging domain. When
 * `getActiveDataAdapter() === "postgres"` the routes in
 * `src/app/api/messages/route.ts` serve conversations + messages from the
 * `conversations` / `messages` tables; the `local-fallback` adapter keeps the
 * historical in-memory demo behavior byte-identical
 * (src/data/rfq/store.ts), the same layering A5 used in
 * `src/modules/rfq/rfq-postgres.ts`.
 *
 * Conversation convention (ADR-007, mirrored in prisma/schema.prisma):
 *   A thread is keyed by (buyerUserId, sellerBusinessId, subject).
 *   buyerUserId      = the session user owning the buyer side
 *   sellerBusinessId = the merchant BusinessProfile owning the seller side
 *   subject          = optional "item"/enquiry context ("" for generic threads)
 * Message senders are always REAL users: buyer posts carry the session user
 * id; supplier posts carry the business owner's user id. senderName is the
 * display label so payloads keep the store MessageItem shape verbatim.
 *
 * Response envelopes, error-code ladders and payload field shapes stay
 * identical across adapters. GETs degrade to the demo store on DB failure
 * (never a 500 on the public surface); writes fail closed with the same
 * SERVER_ERROR envelope instead of forking demo data.
 */

export class MessagingServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "MessagingServiceError";
  }
}

const USER_SELECT = { id: true, fullName: true } as const;
const BUSINESS_SIDE_SELECT = {
  id: true,
  businessName: true,
  verificationStatus: true,
  user: { select: USER_SELECT },
} as const;

const CONVERSATION_INCLUDE = {
  buyerUser: { select: USER_SELECT },
  sellerBusiness: { select: BUSINESS_SIDE_SELECT },
} as const;

interface ConversationRow {
  id: string;
  subject: string;
  lastMessagePreview: string;
  lastMessageAt: Date;
  buyerUserId: string;
  buyerUser: { id: string; fullName: string };
  sellerBusiness: {
    id: string;
    businessName: string;
    verificationStatus: string;
    user: { id: string; fullName: string };
  };
  messages: Array<{
    id: string;
    conversationId: string;
    senderId: string;
    senderName: string;
    content: string;
    createdAt: Date;
  }>;
}

/* -------------------------------------------------------------------------- */
/* Row -> payload mapping (store-shape parity across adapters)                  */
/* -------------------------------------------------------------------------- */

const DAY = 86_400_000;

/**
 * Thread `time` label in the demo store's vocabulary ("10:30 AM" style for
 * today, "Yesterday", "N days ago") — the source page passes such labels
 * straight through to the UI (see formatTime in src/app/messages/page.tsx).
 */
function threadTimeLabel(at: Date): string {
  const diff = Date.now() - at.getTime();
  if (diff < DAY) {
    return at
      .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
      .toUpperCase();
  }
  if (diff < 2 * DAY) return "Yesterday";
  const days = Math.floor(diff / DAY);
  return `${days} days ago`;
}

/** MessageItem shape — identical fields for both adapters. */
export function messageRowToPayload(row: {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  createdAt: Date;
}): MessageItem {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    senderName: row.senderName,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Thread board for the viewer: partner + badge resolve on the OTHER side. */
export function conversationRowToPayload(row: ConversationRow, sessionUser: SessionUser | null): ConversationThreadItem {
  const viewerIsSellerSide =
    !!sessionUser?.businessId && sessionUser.businessId === row.sellerBusiness.id;

  // Buyer board → partner is the supplier (verified badge is the supplier's
  // KYC state); seller board → partner is the buyer (badge shows as verified:
  // the platform attests buyer identity via phone OTP instead of a KYC tier).
  return viewerIsSellerSide
    ? {
        id: row.id,
        partner: row.buyerUser.fullName,
        item: row.subject || "Direct Inquiry",
        lastMsg: row.lastMessagePreview,
        time: threadTimeLabel(row.lastMessageAt),
        verified: true,
      }
    : {
        id: row.id,
        partner: row.sellerBusiness.businessName,
        item: row.subject || "Direct Inquiry",
        lastMsg: row.lastMessagePreview,
        time: threadTimeLabel(row.lastMessageAt),
        verified: row.sellerBusiness.verificationStatus === "VERIFIED",
      };
}

/* -------------------------------------------------------------------------- */
/* Participant scoping + authorization (ADR-007 — private threads, real ids)    */
/* -------------------------------------------------------------------------- */

function isPlatformPrivileged(user: SessionUser | null): boolean {
  return !!user && (user.role === "ADMIN" || user.role === "STAFF");
}

/** Thread read/write allowlist: the buyer owner, the seller business owner, or platform staff. */
export function isConversationParticipant(user: SessionUser | null, row: ConversationRow): boolean {
  if (isPlatformPrivileged(user)) return true;
  if (!user) return false;
  if (user.id === row.buyerUserId) return true;
  return !!user.businessId && user.businessId === row.sellerBusiness.id;
}

/**
 * Viewer-scoped thread preloading. Every surfaced conversation carries its
 * messages (oldest-first) so the response payload keeps the exact demo shape
 * (thread fields + `messages` array in one object).
 */
export async function listPostgresConversations(
  viewer: SessionUser | null,
  filters: { withPartner?: string } = {}
): Promise<ConversationRow[]> {
  const privileged = isPlatformPrivileged(viewer);

  // Authorization posture (acceptance: unauthorized users cannot read
  // conversations): anonymous viewers surface nothing rather than an error,
  // so the PWA shell stays stable while the chat inbox stays empty.
  if (!viewer && !privileged) return [];

  const where: { OR?: Array<Record<string, unknown>> } = {};
  if (!privileged) {
    const buyerSide = { buyerUserId: viewer!.id };
    const sellerSide = viewer!.businessId ? { sellerBusinessId: viewer!.businessId } : null;
    where.OR = sellerSide ? [buyerSide, sellerSide] : [buyerSide];
  }

  const rows = await prisma.conversation.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    include: {
      ...CONVERSATION_INCLUDE,
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  const scoped = rows as unknown as ConversationRow[];

  if (!filters.withPartner) return scoped;

  // `?with=Supplier+Name` — the same bidirectional name containment the demo
  // GET uses (partner lists partner or partner lists needle), matched at the
  // DB layer by business name vs buyer name depending on the viewer side.
  const needle = filters.withPartner.trim().toLowerCase();
  return scoped.filter((row) => {
    const sellerName = row.sellerBusiness.businessName.toLowerCase();
    const buyerName = row.buyerUser.fullName.toLowerCase();
    return (
      sellerName.includes(needle) ||
      needle.includes(sellerName) ||
      buyerName.includes(needle) ||
      needle.includes(buyerName)
    );
  });
}

/** Full threads list payload per conversation row (thread + attached messages). */
export function conversationRowToThreadPayload(
  row: ConversationRow,
  viewer: SessionUser | null
): ConversationThreadItem & { messages: MessageItem[] } {
  return {
    ...conversationRowToPayload(row, viewer),
    // Defensive: some callers (demos, future service code) may pass a row
    // loaded without the messages include — never crash formatting.
    messages: (row.messages ?? []).map(messageRowToPayload),
  };
}

/* -------------------------------------------------------------------------- */
/* Single-conversation read (agent of the ?conversationId= GET filter)         */
/* -------------------------------------------------------------------------- */

/**
 * Loads one conversation WITH its messages for the authorized participant
 * check done by the route. 404 vs the route's ladder belongs to the route;
 * this loader only resolves the row.
 */
export async function loadPostgresConversation(id: string): Promise<ConversationRow | null> {
  const row = await prisma.conversation.findUnique({
    where: { id },
    include: { ...CONVERSATION_INCLUDE, messages: { orderBy: { createdAt: "asc" } } },
  });
  return row ? (row as unknown as ConversationRow) : null;
}

/* -------------------------------------------------------------------------- */
/* find-or-create: ?with= resume + lazy threads keyed (buyer, business, subject)*/
/* -------------------------------------------------------------------------- */

/**
 * Canonical subject key (ADR-007): the generic context label "Direct Inquiry"
 * normalizes to the empty subject so `?with=` resume rows and page POSTs that
 * carry item="Direct Inquiry" converge onto ONE `(buyer, business, subject)`
 * thread instead of splitting forked rows.
 */
function normalizeSubjectKey(subject: string): string {
  const cleaned = subject.trim();
  return cleaned === "Direct Inquiry" ? "" : cleaned;
}

/**
 * Resolves the partner SUPPLIER business from a free-form name using the demo
 * matcher's semantics (exact name → exact containment in either direction,
 * oldest profile first for determinism). Returns null when nothing truthful
 * matches — no foreign keys are ever fabricated.
 */
async function resolvePartnerBusiness(name: string): Promise<{
  id: string;
  businessName: string;
  user: { id: string };
} | null> {
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  const profiles = await prisma.businessProfile.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, businessName: true, user: { select: { id: true } } },
  });
  const exact = profiles.find((p) => p.businessName.toLowerCase() === needle);
  if (exact) return exact;
  const fuzzy = profiles.find(
    (p) =>
      p.businessName.toLowerCase().includes(needle) ||
      needle.includes(p.businessName.toLowerCase())
  );
  if (fuzzy) return fuzzy;
  return null;
}

/**
 * find-or-create a thread for `(viewer-buyer, partner business, subject)` in
 * postgres mode. Requires the VISITOR to be the buyer side of the thread —
 * seller-side threads get created by the buyer (or admin/staff on behalf of),
 * matching the demo POST persona (the buyer side originates threads).
 */
export async function ensurePostgresConversation(
  viewer: SessionUser,
  partnerName: string,
  subject?: string
): Promise<{ row: ConversationRow; created: boolean } | null> {
  const partner = await resolvePartnerBusiness(partnerName);
  if (!partner) return null;

  const cleanedSubject = normalizeSubjectKey(subject || "");
  const existing = await prisma.conversation.findUnique({
    where: {
      buyerUserId_sellerBusinessId_subject: {
        buyerUserId: viewer.id,
        sellerBusinessId: partner.id,
        subject: cleanedSubject,
      },
    },
    include: { ...CONVERSATION_INCLUDE, messages: { orderBy: { createdAt: "asc" } } },
  });

  if (existing) return { row: existing as unknown as ConversationRow, created: false };

  // No foreign key fabrication: without a real partner profile the flow
  // degrades (caller serves the viewer's rest of the feed instead).
  const created = await prisma.conversation.create({
    data: {
      buyerUserId: viewer.id,
      sellerBusinessId: partner.id,
      subject: cleanedSubject,
      lastMessagePreview: "Conversation started",
    },
    include: { ...CONVERSATION_INCLUDE, messages: { orderBy: { createdAt: "asc" } } },
  });
  return { row: created as unknown as ConversationRow, created: true };
}

/* -------------------------------------------------------------------------- */
/* Single-transaction message send (route POST in postgres mode)               */
/* -------------------------------------------------------------------------- */

export interface PostgresMessageSendResult {
  conversation: ConversationRow;
  message: MessageItem;
  /** Posting side resolved from the persisted participants (ADR-007). */
  senderSide: "BUYER" | "SELLER" | "OTHER";
}

/**
 * Loads + authorizes the target conversation, then inserts the message and
 * bumps the thread preview inside ONE transaction, mirroring the demo's
 * read-modify-write postures (thread.lastMsg update) atomically.
 */
export async function sendPostgresMessage(
  viewer: SessionUser,
  input: { conversationId?: string; partner?: string; item?: string; content: string }
): Promise<PostgresMessageSendResult> {
  let conversation: ConversationRow | null = null;

  if (input.conversationId) {
    const row = await prisma.conversation.findUnique({
      where: { id: input.conversationId },
      // `messages` is part of the payload contract (threadLabel fan-out) —
      // omitting it crashed formatting AFTER the send transaction committed
      // (Phase-1.5 sweep regression); every loader now carries the same shape.
      include: { ...CONVERSATION_INCLUDE, messages: { orderBy: { createdAt: "asc" } } },
    });
    if (row) conversation = row as unknown as ConversationRow;
  }

  // Lazy-thread contract (same as the demo store path): no existing id but a
  // named partner → find-or-create `(buyer, business, subject)` then send.
  // Seller-side threads are created on the buyer's initiative (or admin/staff
  // on their behalf), matching the demo POST persona.
  if (!conversation && input.partner) {
    const ensured = await ensurePostgresConversation(viewer, input.partner, input.item);
    if (ensured) conversation = ensured.row;
  }

  if (!conversation) {
    throw new MessagingServiceError(404, "NOT_FOUND", "Conversation not found");
  }

  if (!isConversationParticipant(viewer, conversation)) {
    throw new MessagingServiceError(
      403,
      "FORBIDDEN",
      "You are not a participant of this conversation"
    );
  }

  const viewerIsSellerSide =
    !!viewer.businessId && viewer.businessId === conversation.sellerBusiness.id;
  const viewerIsBuyerSide = viewer.id === conversation.buyerUserId;
  const senderSide: PostgresMessageSendResult["senderSide"] = viewerIsSellerSide
    ? "SELLER"
    : viewerIsBuyerSide
      ? "BUYER"
      : "OTHER";

  // Display parity with the demo store: supplier-side bubbles carry the
  // business name; the buyer side posts under the user's own name.
  const displaySenderName = viewerIsSellerSide
    ? conversation.sellerBusiness.businessName
    : viewer.fullName;

  const createdMessage = await prisma.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: {
        conversationId: conversation!.id,
        senderId: viewer.id,
        senderName: displaySenderName,
        content: input.content,
      },
    });
    await tx.conversation.update({
      where: { id: conversation!.id },
      data: {
        lastMessagePreview: input.content,
        lastMessageAt: message.createdAt,
      },
    });
    return message;
  });

  return {
    conversation,
    message: messageRowToPayload(createdMessage),
    senderSide,
  };
}
