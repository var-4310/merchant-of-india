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
  status: "OPEN" | "QUOTED" | "CLOSED";
  quotesCount: number;
  createdAt: string;
}

export interface QuotationItem {
  id: string;
  requirementId: string;
  sellerBusinessId: string;
  sellerBusinessName: string;
  sellerPhone: string;
  quoteAmount: number;
  gstRate: number; // e.g. 18%
  gstAmount: number;
  totalAmount: number;
  validUntil: string;
  terms: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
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
    quotesCount: 1,
    createdAt: "2026-10-21T08:30:00Z",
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
    createdAt: "2026-10-21T11:00:00Z",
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
