export type RFQStatus = "OPEN" | "QUOTED" | "ACCEPTED" | "CLOSED";

export interface BuyRequirementItem {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  description: string;
  quantity: number;
  unit: string;
  targetBudget?: number;
  deliveryPincode: string;
  deliveryCity: string;
  deliveryState: string;
  status: RFQStatus; // lifecycle: OPEN -> QUOTED -> ACCEPTED -> CLOSED
  quotesCount: number;
  createdAt: string;
}

export type QuotationStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface QuotationItem {
  id: string;
  requirementId: string;
  sellerBusinessId: string;
  sellerBusinessName: string;
  sellerPhone: string;
  quoteAmount: number; // base amount in ₹, excludes GST
  gstRate: number; // e.g. 18%
  gstAmount: number;
  totalAmount: number;
  validUntil: string;
  terms: string; // delivery estimate, payment terms, freight & quality terms
  status: QuotationStatus;
  sellerVerified?: boolean; // GST/business verification state at submission
  createdAt: string;
}

/**
 * Consistent GST math used by both the quotation API and the comparison matrix.
 * Base + GST% -> GST amount and invoice total, rounded to 2 decimals (paise).
 */
export function computeQuotationTotals(baseAmount: number, gstRate: number) {
  const quoteAmount = Math.round(Number(baseAmount) * 100) / 100;
  const safeRate = Number(gstRate) || 0;
  const gstAmount = Math.round(((quoteAmount * safeRate) / 100) * 100) / 100;
  return {
    quoteAmount,
    gstRate: safeRate,
    gstAmount,
    totalAmount: Math.round((quoteAmount + gstAmount) * 100) / 100,
  };
}

const VALID_QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  PENDING: ["ACCEPTED", "REJECTED"],
  ACCEPTED: [],
  REJECTED: [],
};

export type QuotationTransitionResult =
  | { ok: true; quotation: QuotationItem; rfq: BuyRequirementItem | undefined }
  | { ok: false; code: string; message: string };

/**
 * Lifecycle-guarded quotation status transition persisted into the in-memory store.
 * Rules: PENDING -> ACCEPTED | REJECTED only; a requirement can have at most one
 * ACCEPTED quote; expired quotations cannot be accepted. GST amounts stay frozen
 * (only `status` mutates), keeping invoice math consistent.
 */
export function transitionQuotationStatus(
  quotationId: string,
  nextStatus: QuotationStatus
): QuotationTransitionResult {
  const quote = IN_MEMORY_QUOTATIONS.find((q) => q.id === quotationId);
  if (!quote) {
    return { ok: false, code: "NOT_FOUND", message: "Quotation not found" };
  }
  if (!VALID_QUOTATION_TRANSITIONS[quote.status]?.includes(nextStatus)) {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Quotation cannot move from ${quote.status} to ${nextStatus}`,
    };
  }
  if (nextStatus === "ACCEPTED") {
    const alreadyWinner = IN_MEMORY_QUOTATIONS.find(
      (q) => q.requirementId === quote.requirementId && q.id !== quote.id && q.status === "ACCEPTED"
    );
    if (alreadyWinner) {
      return {
        ok: false,
        code: "QUOTE_ALREADY_ACCEPTED",
        message: "Another quotation for this requirement has already been accepted",
      };
    }
    if (!["PENDING"].includes(quote.status)) {
      return { ok: false, code: "INVALID_TRANSITION", message: "Quotation is not active" };
    }
    const expiry = new Date(`${quote.validUntil}T23:59:59.999Z`).getTime();
    if (Number.isFinite(expiry) && expiry < Date.now()) {
      return { ok: false, code: "QUOTE_EXPIRED", message: "Quotation validity period has elapsed" };
    }
  }

  quote.status = nextStatus;
  const rfq = IN_MEMORY_RFQS.find((r) => r.id === quote.requirementId);
  if (rfq) {
    if (nextStatus === "ACCEPTED") {
      rfq.status = "ACCEPTED";
    } else if (rfq.status === "OPEN") {
      rfq.status = "QUOTED";
    }
  }
  return { ok: true, quotation: quote, rfq };
}

export interface DirectEnquiryItem {
  id: string;
  listingId?: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  sellerBusinessId: string;
  subject: string;
  message: string;
  quantity?: number;
  unit?: string;
  createdAt: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  createdAt: string;
}

export interface ConversationThreadItem {
  id: string;
  partner: string;
  item: string;
  lastMsg: string;
  time: string;
  verified?: boolean;
}

// In-memory runtime stores for demo/development before Postgres sync
export const IN_MEMORY_RFQS: BuyRequirementItem[] = [
  {
    id: "rfq-101",
    buyerId: "usr_buyer_delhi",
    buyerName: "Rajiv Sharma (Precision Tools Pvt Ltd)",
    buyerPhone: "+919811122233",
    title: "Need 2,000 kg Stainless Steel SS-304 Hex Head Bolts",
    categorySlug: "industrial-machinery-tools",
    categoryName: "Industrial Machinery & Tools",
    description: "Urgent requirement for M12 x 50mm and M16 x 60mm SS-304 bolts with test certificate for manufacturing unit in Okhla, Delhi.",
    quantity: 2000,
    unit: "kg",
    targetBudget: 280000,
    deliveryPincode: "110020",
    deliveryCity: "New Delhi",
    deliveryState: "Delhi",
    status: "OPEN",
    quotesCount: 3,
    createdAt: "2026-10-21T08:30:00Z",
  },
  {
    id: "rfq-102",
    buyerId: "usr_buyer_delhi",
    buyerName: "Rajiv Sharma (Precision Tools Pvt Ltd)",
    buyerPhone: "+919811122233",
    title: "3-Phase IE3 Industrial Motors (10 HP) for Production Line",
    categorySlug: "industrial-machinery-tools",
    categoryName: "Industrial Machinery & Tools",
    description: "Two IE3 efficiency 10 HP 3-phase motors with 1-year warranty for line upgrade at Okhla plant. Requesting dispatch to Delhi.",
    quantity: 2,
    unit: "units",
    targetBudget: 50000,
    deliveryPincode: "110020",
    deliveryCity: "New Delhi",
    deliveryState: "Delhi",
    status: "ACCEPTED",
    quotesCount: 1,
    createdAt: "2026-10-18T07:45:00Z",
  },
];

export const IN_MEMORY_QUOTATIONS: QuotationItem[] = [
  {
    id: "quo-201",
    requirementId: "rfq-101",
    sellerBusinessId: "biz-bharat-fasteners",
    sellerBusinessName: "Bharat Fasteners & Alloys Ltd.",
    sellerPhone: "+919814012345",
    quoteAmount: 290000,
    gstRate: 18,
    gstAmount: 52200,
    totalAmount: 342200,
    validUntil: "2026-11-15",
    terms: "Payment 30% advance with PO, 70% against dispatch. Delivery within 5 business days to Okhla, New Delhi.",
    status: "PENDING",
    sellerVerified: true,
    createdAt: "2026-10-21T11:00:00Z",
  },
  {
    id: "quo-202",
    requirementId: "rfq-101",
    // Must reference a REAL seeded business profile id (`PREVIEW_SUPPLIERS`).
    // Quote rows are persisted into quotations.seller_business_id, so a fake id
    // here breaks foreign-key integrity during `npm run db:seed` (P2003).
    sellerBusinessId: "southline-engineering",
    sellerBusinessName: "Southline Engineering",
    sellerPhone: "+919841077881",
    quoteAmount: 284500,
    gstRate: 18,
    gstAmount: 51210,
    totalAmount: 335710,
    validUntil: "2026-11-20",
    terms: "Payment 50% advance with PO, balance on dispatch in 7 working days. Mill test certificates and BIS mark included.",
    status: "PENDING",
    sellerVerified: true,
    createdAt: "2026-10-21T09:15:00Z",
  },
  {
    id: "quo-203",
    requirementId: "rfq-101",
    sellerBusinessId: "biz-ludhiana-steel-traders",
    sellerBusinessName: "Ludhiana Steel Traders",
    sellerPhone: "+919878112299",
    quoteAmount: 297500,
    gstRate: 18,
    gstAmount: 53550,
    totalAmount: 351050,
    validUntil: "2026-11-10",
    terms: "Freight to buyer godown included. Payment 100% against delivery. GST certification available on request.",
    status: "PENDING",
    sellerVerified: false,
    createdAt: "2026-10-21T13:40:00Z",
  },
  {
    id: "quo-301",
    requirementId: "rfq-102",
    sellerBusinessId: "southline-engineering",
    sellerBusinessName: "Southline Engineering",
    sellerPhone: "+919841077881",
    quoteAmount: 37288,
    gstRate: 18,
    gstAmount: 6711.84,
    totalAmount: 43999.84,
    validUntil: "2026-11-30",
    terms: "WISPR-approved IE3 motors, 1-year onsite warranty. Dispatch ex-Coimbatore in 9 days; payment 40% advance.",
    status: "ACCEPTED",
    sellerVerified: true,
    createdAt: "2026-10-19T10:05:00Z",
  },
];

export const IN_MEMORY_ENQUIRIES: DirectEnquiryItem[] = [];

export const IN_MEMORY_CONVERSATIONS: ConversationThreadItem[] = [
  {
    id: "th-1",
    partner: "Acme Textiles Pvt. Ltd.",
    item: "500 Cotton T-Shirts Plain",
    lastMsg: "We can confirm dispatch within 5 working days at ₹125/piece + GST.",
    time: "10:30 AM",
    verified: true,
  },
  {
    id: "th-2",
    partner: "Southline Engineering",
    item: "3-Phase Electric Motor",
    lastMsg: "The technical specification sheet is attached for your review.",
    time: "Yesterday",
    verified: true,
  },
  {
    id: "th-3",
    partner: "Greenfield Agro Exports",
    item: "500 kg Basmati Rice",
    lastMsg: "Payment terms are 30% advance with Purchase Order.",
    time: "2 days ago",
    verified: true,
  },
  {
    id: "th-4",
    partner: "Bharat Fasteners & Alloys Ltd.",
    item: "SS-304 Hex Head Bolts",
    lastMsg: "Quotation sent for ₹3,42,200 total incl. 18% GST.",
    time: "11:00 AM",
    verified: true,
  },
];

export const IN_MEMORY_MESSAGES: MessageItem[] = [
  {
    id: "msg-1",
    conversationId: "th-1",
    senderId: "supplier-acme",
    senderName: "Acme Textiles Pvt. Ltd.",
    content: "Hello! We saw your requirement for 500 cotton t-shirts.",
    createdAt: "2026-10-21T10:15:00Z",
  },
  {
    id: "msg-2",
    conversationId: "th-1",
    senderId: "guest-user",
    senderName: "Verified Buyer",
    content: "Hi, what would be the per-piece rate including 18% GST and shipping to Delhi?",
    createdAt: "2026-10-21T10:20:00Z",
  },
  {
    id: "msg-3",
    conversationId: "th-1",
    senderId: "supplier-acme",
    senderName: "Acme Textiles Pvt. Ltd.",
    content: "We can confirm dispatch within 5 working days at ₹125/piece + GST.",
    createdAt: "2026-10-21T10:30:00Z",
  },
  {
    id: "msg-4",
    conversationId: "th-2",
    senderId: "supplier-southline",
    senderName: "Southline Engineering",
    content: "The technical specification sheet is attached for your review.",
    createdAt: "2026-10-20T14:00:00Z",
  },
  {
    id: "msg-5",
    conversationId: "th-3",
    senderId: "supplier-greenfield",
    senderName: "Greenfield Agro Exports",
    content: "Payment terms are 30% advance with Purchase Order.",
    createdAt: "2026-10-19T09:30:00Z",
  },
  {
    id: "msg-6",
    conversationId: "th-4",
    senderId: "biz-bharat-fasteners",
    senderName: "Bharat Fasteners & Alloys Ltd.",
    content: "Quotation sent for ₹3,42,200 total incl. 18% GST.",
    createdAt: "2026-10-21T11:00:00Z",
  },
];
