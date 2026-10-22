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
