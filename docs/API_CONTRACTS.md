# API CONTRACTS & INTERFACE DEFINITIONS — MERCHANT OF INDIA

**Document Version:** 1.0  
**Status:** Approved Reference  
**Owner:** Agent A0 (Integrator)  

All agents must adhere strictly to the JSON data models and response envelopes defined herein.

---

## 1. Global Response Envelope

All API endpoints must return a standardized JSON response format:

```typescript
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    timestamp: string;
  };
}
```

---

## 2. Core Domain Contracts

### 2.1 User & Authentication (A3)
```typescript
export type UserRole = 'BUYER' | 'SELLER' | 'ADMIN' | 'STAFF';

export interface User {
  id: string;
  phoneNumber: string;
  phoneVerified: boolean;
  email?: string;
  emailVerified?: boolean;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

### 2.2 Business Profile (A4)
```typescript
export type BusinessType = 'MANUFACTURER' | 'WHOLESALER' | 'DISTRIBUTOR' | 'RETAILER' | 'SERVICE_PROVIDER';
export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface BusinessProfile {
  id: string;
  userId: string;
  businessName: string;
  slug: string;
  businessType: BusinessType;
  description: string;
  gstin?: string;
  pan?: string;
  verificationStatus: VerificationStatus;
  state: string;
  city: string;
  pincode: string;
  address: string;
  website?: string;
  logoUrl?: string;
  bannerUrl?: string;
  yearEstablished?: number;
  employeeCount?: string;
  createdAt: string;
  updatedAt: string;
}
```

### 2.3 Listings: Products vs Services (A4)
```typescript
export type ListingType = 'PRODUCT' | 'SERVICE';
export type ListingStatus = 'DRAFT' | 'PENDING_MODERATION' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';

export interface ProductListing {
  id: string;
  businessId: string;
  title: string;
  slug: string;
  type: 'PRODUCT';
  categoryId: string;
  status: ListingStatus;
  description: string;
  images: string[];
  
  // Product specific
  priceMin?: number;
  priceMax?: number;
  priceUnit?: string; // e.g. "per piece", "per metric ton"
  minOrderQuantity?: number;
  supplyCapacity?: string;
  specifications: Record<string, string>;
  
  viewsCount: number;
  enquiriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceListing {
  id: string;
  businessId: string;
  title: string;
  slug: string;
  type: 'SERVICE';
  categoryId: string;
  status: ListingStatus;
  description: string;
  images: string[];
  
  // Service specific
  rateMin?: number;
  rateMax?: number;
  rateType?: 'HOURLY' | 'FIXED' | 'PER_DAY' | 'ON_INSPECTION';
  serviceAreas: string[]; // cities or districts
  qualifications?: string[];
  
  viewsCount: number;
  enquiriesCount: number;
  createdAt: string;
  updatedAt: string;
}
```

### 2.4 Enquiries, RFQs & Quotations (A5)
```typescript
export type RFQStatus = 'OPEN' | 'QUOTED' | 'CLOSED' | 'CANCELLED';

export interface BuyRequirement {
  id: string;
  buyerId: string;
  title: string;
  description: string;
  categoryId: string;
  quantity: number;
  unit: string;
  targetBudget?: number;
  expectedDeliveryDate?: string;
  deliveryPincode: string;
  status: RFQStatus;
  quotesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Quotation {
  id: string;
  requirementId: string;
  sellerBusinessId: string;
  quoteAmount: number;
  gstAmount: number;
  totalAmount: number;
  validUntil: string;
  terms: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  createdAt: string;
}
```

### 2.5 Contact Unlocking / Privacy Shield (A3 + A4) — implemented
Private contact details (seller phone/WhatsApp/email, buyer phone, raw message identities) are **never rendered without an authorized server session**. Shielding happens server-side in every payload — there is deliberately no standalone "reveal" endpoint to hit; the authed read IS the unlock.

Implemented mask semantics (`maskSellerContact`, applied API-wide):
- Every contact-bearing payload carries `contactShielded: true | false`.
- Unauthenticated view: masked form `+91 98••• •••••`, full commercial data (amounts, GST, terms, business name) stays usable.
- **Raw seller contact returned only to:** (a) a buyer session owning the parent RFQ/listing, (b) the quoting business reading its own bid, (c) ADMIN/STAFF sessions. Competing sellers and foreign sessions always receive the masked form.
- **Raw buyer contact returned only to:** the owning buyer on their own requirements, or ADMIN/STAFF.
- **All write endpoints in the live-database (`postgres`) posture require an authenticated session** — cookie-less writes receive `401 UNAUTHORIZED`. The interactive preview posture (in-memory adapter, non-production) resolves cookie-less requests to the designated demo buyer per the adapter contract (`getActiveDataAdapter()`, see `docs/DECISIONS.md` ADR-005/ADR-006).

```typescript
export interface ShieldedContact {
  phone: string;          // raw or masked `+91 98••• •••••` per authorization
  whatsapp?: string;
  email?: string;
  contactShielded: boolean;
}
```

*Phase-2 refinement (planned): `POST /api/v1/sellers/:id/reveal-contact` will additionally record explicit unlock events in `AuditLog` and increment seller lead counters; the current authed-GET authorization delivers equivalent semantics and is pinned by the regression suite.*
