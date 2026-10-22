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

### 2.5 Contact Unlocking / Privacy Shield (A3 + A4)
```typescript
export interface SellerContactDetails {
  phone: string;
  whatsapp?: string;
  email: string;
  contactPerson: string;
  revealedAt: string;
}
```
*Rule: Private contact details are never rendered without a verified server session (`POST /api/v1/sellers/:id/reveal-contact`).*
