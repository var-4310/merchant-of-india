export interface UnifiedListing {
  id: string;
  businessId: string;
  businessName: string;
  businessVerification: "VERIFIED" | "PENDING" | "UNVERIFIED";
  title: string;
  slug: string;
  type: "PRODUCT" | "SERVICE";
  categorySlug: string;
  categoryName: string;
  description: string;
  images: string[];
  state: string;
  city: string;
  pincode: string;
  
  // Product-specific attributes
  priceMin?: number;
  priceMax?: number;
  priceUnit?: string;
  minOrderQuantity?: number;
  supplyCapacity?: string;
  specifications?: Record<string, string>;

  // Service-specific attributes
  rateMin?: number;
  rateMax?: number;
  rateType?: "HOURLY" | "FIXED" | "PER_DAY" | "ON_INSPECTION";
  serviceAreas?: string[];
  qualifications?: string[];

  // Protected Contact Details (Shielded server-side)
  sellerContact: {
    contactPerson: string;
    phone: string;
    whatsapp?: string;
    email: string;
  };

  isFeatured: boolean;
  viewsCount: number;
  createdAt: string;
}

export const SEED_LISTINGS: UnifiedListing[] = [
  {
    id: "lst-fasteners-01",
    businessId: "biz-bharat-fasteners",
    businessName: "Bharat Fasteners & Alloys Ltd.",
    businessVerification: "VERIFIED",
    title: "Stainless Steel SS-304 Heavy Duty Fasteners & Hex Bolts",
    slug: "stainless-steel-ss-304-heavy-duty-fasteners",
    type: "PRODUCT",
    categorySlug: "industrial-machinery-tools",
    categoryName: "Industrial Machinery & Tools",
    description: "High-tensile Grade 8.8 and SS-304/316 fasteners for heavy engineering, automotive, and infrastructure projects. Rust-proof, tested to ASTM standards with test certificate.",
    images: ["/images/fasteners.jpg"],
    state: "Punjab",
    city: "Ludhiana",
    pincode: "141003",
    priceMin: 140,
    priceMax: 180,
    priceUnit: "per kg",
    minOrderQuantity: 500,
    supplyCapacity: "50 Metric Tons / Month",
    specifications: {
      Grade: "SS-304 / SS-316",
      Standard: "DIN 933, ISO 4017",
      Finish: "Passivated / Polished",
      Diameter: "M6 to M36",
    },
    sellerContact: {
      contactPerson: "Harpreet Singh (Sales Director)",
      phone: "+919814012345",
      whatsapp: "+919814012345",
      email: "sales@bharatfasteners.example.in",
    },
    isFeatured: true,
    viewsCount: 342,
    createdAt: "2026-10-15T10:00:00Z",
  },
  {
    id: "lst-solar-epc-02",
    businessId: "biz-suryashakti",
    businessName: "SuryaShakti Green Power Solutions",
    businessVerification: "VERIFIED",
    title: "Turnkey Commercial & Industrial Solar Rooftop EPC",
    slug: "turnkey-commercial-industrial-solar-rooftop-epc",
    type: "SERVICE",
    categorySlug: "commercial-industrial-services",
    categoryName: "Commercial & Industrial Services",
    description: "End-to-end solar engineering, procurement, state net-metering approvals, Tier-1 mono-PERC panels, high-efficiency string inverters, and 5-year comprehensive O&M.",
    images: ["/images/solar.jpg"],
    state: "Gujarat",
    city: "Ahmedabad",
    pincode: "380015",
    rateMin: 42000,
    rateMax: 48000,
    rateType: "FIXED",
    serviceAreas: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Gandhinagar"],
    qualifications: ["MNRE Channel Partner", "Certified Solar PV Engineers", "ISO 9001:2015"],
    sellerContact: {
      contactPerson: "Bhavin Patel (Chief Technical Officer)",
      phone: "+919825098765",
      whatsapp: "+919825098765",
      email: "bhavin@suryashakti.example.in",
    },
    isFeatured: true,
    viewsCount: 512,
    createdAt: "2026-10-18T14:30:00Z",
  },
  {
    id: "lst-boxes-03",
    businessId: "biz-deccan-paper",
    businessName: "Deccan Paper Crafts & Packaging",
    businessVerification: "VERIFIED",
    title: "Corrugated 5-Ply Heavy Duty Shipping & Export Packaging Boxes",
    slug: "corrugated-5-ply-heavy-duty-shipping-packaging-boxes",
    type: "PRODUCT",
    categorySlug: "industrial-machinery-tools",
    categoryName: "Industrial Packaging",
    description: "Multi-ply customized corrugated boxes for electronics, pharma, and agricultural exports. High bursting strength (BF 18-28) with 4-color custom flexo printing.",
    images: ["/images/boxes.jpg"],
    state: "Telangana",
    city: "Hyderabad",
    pincode: "500037",
    priceMin: 18,
    priceMax: 35,
    priceUnit: "per box",
    minOrderQuantity: 2000,
    supplyCapacity: "100,000 Boxes / Week",
    specifications: {
      "Ply Structure": "5-Ply (3 Kraft + 2 Fluting)",
      "Bursting Factor": "22 BF",
      Printing: "High Quality Multi-color Flexographic",
    },
    sellerContact: {
      contactPerson: "K. Venkat Rao (General Manager)",
      phone: "+919849054321",
      whatsapp: "+919849054321",
      email: "orders@deccanpaper.example.in",
    },
    isFeatured: false,
    viewsCount: 189,
    createdAt: "2026-10-19T09:15:00Z",
  },
];
