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
export const IN_MEMORY_MESSAGES: MessageItem[] = [];
