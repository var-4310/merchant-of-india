import { NextRequest, NextResponse } from "next/server";
import { ADMIN_VERIFICATIONS, AdminVerificationApplication, ADMIN_AUDIT_LOGS, AdminAuditLog } from "@/data/adminStore";
import { SEED_LISTINGS, UnifiedListing } from "@/data/listings";
import { PREVIEW_SUPPLIERS, PreviewSupplier } from "@/data/previewCatalog";
import { verifySessionToken } from "@/lib/auth/session";

// GSTIN Regex: 2 digits state code, 5 uppercase letters, 4 digits, 1 letter, 1 alphanumeric/letter, 'Z', 1 alphanumeric
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

// PAN Regex: 5 uppercase letters, 4 digits, 1 uppercase letter
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Check optional authenticated session
    const token = request.cookies.get("mo_session")?.value;
    const sessionUser = token ? verifySessionToken(token) : null;

    const {
      // Step 1
      businessName,
      tradeName,
      businessType, // MANUFACTURER, WHOLESALER, DISTRIBUTOR, RETAILER, SERVICE_PROVIDER
      description,
      yearEstablished,

      // Step 2
      gstin,
      pan,

      // Step 3
      address,
      pincode,
      city,
      state,
      contactPerson,
      phone,
      email,

      // Step 4: First listing
      firstListing,

      // Step 5: Document submission / KYC
      documents,
    } = body;

    // Validation
    if (!businessName || !businessType) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Business name and type are required." } },
        { status: 400 }
      );
    }

    // Format check for GSTIN & PAN
    const cleanGstin = (gstin || "").trim().toUpperCase();
    const cleanPan = (pan || "").trim().toUpperCase();

    if (!cleanGstin || !GSTIN_REGEX.test(cleanGstin)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_GSTIN",
            message: "Invalid GSTIN format. Must be 15 alphanumeric characters (e.g., 07AAAAA0000A1Z5).",
          },
        },
        { status: 400 }
      );
    }

    if (!cleanPan || !PAN_REGEX.test(cleanPan)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_PAN",
            message: "Invalid PAN format. Must be 10 characters (e.g., ABCDE1234F).",
          },
        },
        { status: 400 }
      );
    }

    if (!address || !pincode || !city || !state || !contactPerson) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Registered address, pincode, city, state and contact person are required." } },
        { status: 400 }
      );
    }

    // Generate unique business ID and slug
    const timestamp = Date.now();
    const baseSlug = (tradeName || businessName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const businessId = `biz-${baseSlug}-${timestamp.toString().slice(-4)}`;
    const businessSlug = `${baseSlug}-${timestamp.toString().slice(-4)}`;

    // 1. Persist Business to Preview Suppliers Store
    const newSupplier: PreviewSupplier = {
      id: businessSlug,
      name: tradeName || businessName,
      initials: (tradeName || businessName)
        .split(" ")
        .slice(0, 2)
        .map((w: string) => w[0]?.toUpperCase() || "")
        .join("") || "MO",
      area: `${city}, ${state}`,
      type: businessType.charAt(0) + businessType.slice(1).toLowerCase().replace(/_/g, " "),
      rating: "5.0",
      reviews: 1,
      response: "100%",
      year: yearEstablished ? Number(yearEstablished) : 2026,
      verified: false,
      description: description || `Verified Indian enterprise in ${city}, ${state}.`,
    };
    PREVIEW_SUPPLIERS.unshift(newSupplier);

    // 2. Persist to Admin Moderation & Verification Queue
    const newVerification: AdminVerificationApplication = {
      id: `ver-${timestamp.toString().slice(-6)}`,
      businessName: businessName,
      applicantName: contactPerson,
      phone: phone || sessionUser?.phoneNumber || "+919800000000",
      gstin: cleanGstin,
      pan: cleanPan,
      businessType,
      city,
      state,
      status: "PENDING",
      submittedAt: new Date().toISOString(),
    };
    ADMIN_VERIFICATIONS.unshift(newVerification);

    // Record submission into Admin Audit Log
    const onboardingLog: AdminAuditLog = {
      id: `log-${timestamp.toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      action: "SELLER_APPLICATION_SUBMITTED",
      entityType: "BusinessProfile",
      entityId: newVerification.id,
      entityName: businessName,
      actor: `${contactPerson} (${phone || sessionUser?.phoneNumber || "Supplier"})`,
      details: `New seller onboarded with GSTIN ${cleanGstin}. Business profile created in PENDING verification state.`,
    };
    ADMIN_AUDIT_LOGS.unshift(onboardingLog);

    // 3. Create First Listing if provided
    let createdListing = null;
    if (firstListing && firstListing.title) {
      const listingSlug = `${firstListing.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${timestamp.toString().slice(-4)}`;
      const isService = firstListing.type === "SERVICE";

      const newListing: UnifiedListing = {
        id: `lst-${timestamp.toString().slice(-6)}`,
        businessId: businessSlug,
        businessName: tradeName || businessName,
        businessVerification: "PENDING",
        title: firstListing.title,
        slug: listingSlug,
        type: isService ? "SERVICE" : "PRODUCT",
        categorySlug: firstListing.categorySlug || (isService ? "commercial-industrial-services" : "industrial-machinery-tools"),
        categoryName: firstListing.categoryName || (isService ? "Commercial & Industrial Services" : "Industrial Machinery & Tools"),
        description: firstListing.description || `${firstListing.title} supplied by ${tradeName || businessName}.`,
        images: firstListing.images && firstListing.images.length > 0 ? firstListing.images : ["/images/sample-product.jpg"],
        state,
        city,
        pincode,
        isFeatured: false,
        viewsCount: 0,
        createdAt: new Date().toISOString(),
        sellerContact: {
          contactPerson,
          phone: phone || sessionUser?.phoneNumber || "+919800000000",
          email: email || `${businessSlug}@merchantofindia.in`,
        },
      };

      if (!isService) {
        newListing.priceMin = firstListing.priceMin ? Number(firstListing.priceMin) : 0;
        newListing.priceMax = firstListing.priceMax ? Number(firstListing.priceMax) : undefined;
        newListing.priceUnit = firstListing.priceUnit || "piece";
        newListing.minOrderQuantity = firstListing.minOrderQuantity ? Number(firstListing.minOrderQuantity) : 1;
        newListing.supplyCapacity = firstListing.supplyCapacity || undefined;
        newListing.specifications = firstListing.specifications || {};
      } else {
        newListing.rateMin = firstListing.rateMin ? Number(firstListing.rateMin) : 0;
        newListing.rateMax = firstListing.rateMax ? Number(firstListing.rateMax) : undefined;
        newListing.rateType = firstListing.rateType || "FIXED";
        newListing.serviceAreas = firstListing.serviceAreas || [city];
        newListing.qualifications = firstListing.qualifications || [];
      }

      SEED_LISTINGS.unshift(newListing);
      createdListing = newListing;
    }

    return NextResponse.json({
      success: true,
      data: {
        businessId,
        businessSlug,
        businessName,
        tradeName: tradeName || businessName,
        verificationId: newVerification.id,
        verificationStatus: "PENDING",
        listing: createdListing,
        documentsSubmitted: (documents || []).length,
        message: "Seller onboarding completed successfully. Business profile and listing submitted for KYC moderation.",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVER_ERROR",
          message: "Failed to process seller onboarding.",
          details: String(error),
        },
      },
      { status: 500 }
    );
  }
}
