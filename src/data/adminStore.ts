export interface AdminVerificationApplication {
  id: string;
  businessName: string;
  applicantName: string;
  phone: string;
  gstin: string;
  pan: string;
  businessType: string;
  city: string;
  state: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  submittedAt: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  action: "SELLER_VERIFY_APPROVED" | "SELLER_VERIFY_REJECTED" | "SELLER_APPLICATION_SUBMITTED" | "LISTING_APPROVED" | "SYSTEM_CONFIG" | "SELLER_CONTACT_UNLOCKED";
  entityType: "BusinessProfile" | "Listing" | "User" | "System";
  entityId: string;
  entityName: string;
  actor: string;
  details: string;
}

export const ADMIN_VERIFICATIONS: AdminVerificationApplication[] = [
  {
    id: "ver-01",
    businessName: "Bharat Fasteners & Alloys Ltd.",
    applicantName: "Harpreet Singh",
    phone: "+919814012345",
    gstin: "03AABCB1234A1Z5",
    pan: "AABCB1234A",
    businessType: "MANUFACTURER",
    city: "Ludhiana",
    state: "Punjab",
    status: "VERIFIED",
    submittedAt: "2026-10-15T10:00:00Z",
    verifiedAt: "2026-10-15T11:15:00Z",
  },
  {
    id: "ver-02",
    businessName: "SuryaShakti Green Power Solutions",
    applicantName: "Bhavin Patel",
    phone: "+919825098765",
    gstin: "24AACCS9876B1ZQ",
    pan: "AACCS9876B",
    businessType: "SERVICE_PROVIDER",
    city: "Ahmedabad",
    state: "Gujarat",
    status: "PENDING",
    submittedAt: "2026-10-20T14:00:00Z",
  },
  {
    id: "ver-03",
    businessName: "Deccan Paper Crafts",
    applicantName: "K. Venkat Rao",
    phone: "+919849054321",
    gstin: "36AABCD4567C1Z8",
    pan: "AABCD4567C",
    businessType: "WHOLESALER",
    city: "Hyderabad",
    state: "Telangana",
    status: "PENDING",
    submittedAt: "2026-10-21T09:30:00Z",
  },
];

export const ADMIN_AUDIT_LOGS: AdminAuditLog[] = [
  {
    id: "log-101",
    timestamp: "2026-10-21T09:30:00Z",
    action: "SELLER_APPLICATION_SUBMITTED",
    entityType: "BusinessProfile",
    entityId: "ver-03",
    entityName: "Deccan Paper Crafts",
    actor: "Self-Registered (K. Venkat Rao)",
    details: "New seller onboarding application submitted with GSTIN 36AABCD4567C1Z8.",
  },
  {
    id: "log-102",
    timestamp: "2026-10-20T14:00:00Z",
    action: "SELLER_APPLICATION_SUBMITTED",
    entityType: "BusinessProfile",
    entityId: "ver-02",
    entityName: "SuryaShakti Green Power Solutions",
    actor: "Self-Registered (Bhavin Patel)",
    details: "New seller onboarding application submitted with GSTIN 24AACCS9876B1ZQ.",
  },
  {
    id: "log-103",
    timestamp: "2026-10-15T11:15:00Z",
    action: "SELLER_VERIFY_APPROVED",
    entityType: "BusinessProfile",
    entityId: "ver-01",
    entityName: "Bharat Fasteners & Alloys Ltd.",
    actor: "Admin (admin@merchantofindia.com)",
    details: "GSTIN 03AABCB1234A1Z5 verified against MCA/GSTN records. Green Verified Badge granted.",
  },
  {
    id: "log-104",
    timestamp: "2026-10-15T10:00:00Z",
    action: "SELLER_APPLICATION_SUBMITTED",
    entityType: "BusinessProfile",
    entityId: "ver-01",
    entityName: "Bharat Fasteners & Alloys Ltd.",
    actor: "Self-Registered (Harpreet Singh)",
    details: "Initial seller onboarding submitted with PAN AABCB1234A and factory license.",
  },
];
