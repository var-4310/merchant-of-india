"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { lookupPincode } from "@/data/pincodes";

// Indian GSTIN format: 2 digits + 5 chars + 4 digits + 1 char + 1 char + 'Z' + 1 char
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
// PAN format: 5 chars + 4 digits + 1 char
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  type: "PRODUCT" | "SERVICE" | "BOTH";
}

interface SubmittedSuccessData {
  businessId: string;
  businessSlug: string;
  businessName: string;
  tradeName: string;
  verificationId: string;
  verificationStatus: string;
  listing?: {
    id: string;
    title: string;
    type: string;
  };
}

export default function SellerOnboardingPage() {
  // Current Step (1 to 5)
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<SubmittedSuccessData | null>(null);

  // Categories list
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  // Step 1: Business Details
  const [legalName, setLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [businessType, setBusinessType] = useState<
    "MANUFACTURER" | "WHOLESALER" | "DISTRIBUTOR" | "RETAILER" | "SERVICE_PROVIDER"
  >("MANUFACTURER");
  const [yearEstablished, setYearEstablished] = useState("2020");
  const [businessDescription, setBusinessDescription] = useState("");

  // Step 2: GSTIN & PAN
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [gstinValid, setGstinValid] = useState<boolean | null>(null);
  const [panValid, setPanValid] = useState<boolean | null>(null);

  // Step 3: Registered Address & Location Lookup
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("+91 98140 12345");
  const [email, setEmail] = useState("");
  const [pincodeAutoFilled, setPincodeAutoFilled] = useState(false);

  // Step 4: First Listing Creation
  const [listingType, setListingType] = useState<"PRODUCT" | "SERVICE">("PRODUCT");
  const [listingTitle, setListingTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [listingDescription, setListingDescription] = useState("");
  // Product specific
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [priceUnit, setPriceUnit] = useState("piece");
  const [minOrderQuantity, setMinOrderQuantity] = useState("50");
  const [supplyCapacity, setSupplyCapacity] = useState("5000 units/month");
  const [specMaterial, setSpecMaterial] = useState("SS-304 Grade");
  const [specOrigin, setSpecOrigin] = useState("Made in India");
  // Service specific
  const [rateMin, setRateMin] = useState("");
  const [rateMax, setRateMax] = useState("");
  const [rateType, setRateType] = useState<"FIXED" | "HOURLY" | "PER_DAY" | "ON_INSPECTION">("FIXED");
  const [serviceAreas, setServiceAreas] = useState("");
  const [qualifications, setQualifications] = useState("ISO 9001 Certified, MSME Registered");

  // Step 5: Document Submission / KYC Verification
  const [docType, setDocType] = useState("GST_CERTIFICATE");
  const [fileName, setFileName] = useState("");
  const [docsList, setDocsList] = useState<Array<{ type: string; name: string; date: string }>>([]);
  const [kycDeclaration, setKycDeclaration] = useState(false);

  // Load categories
  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await fetch("/api/categories");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setCategories(json.data);
          if (json.data.length > 0) {
            setCategoryId(json.data[0].id);
          }
        }
      } catch {
        // Fallback categories
        setCategories([
          { id: "cat-machinery", name: "Industrial Machinery & Tools", slug: "industrial-machinery-tools", type: "PRODUCT" },
          { id: "cat-electrical", name: "Electrical & Electronics", slug: "electrical-electronics", type: "PRODUCT" },
          { id: "cat-services", name: "Commercial & Industrial Services", slug: "commercial-industrial-services", type: "SERVICE" },
          { id: "cat-textiles", name: "Textiles, Fabrics & Apparel", slug: "textiles-fabrics-apparel", type: "PRODUCT" },
        ]);
        setCategoryId("cat-machinery");
      }
    }
    loadCategories();
  }, []);

  const handleListingTypeChange = (type: "PRODUCT" | "SERVICE") => {
    setListingType(type);
    const matched = categories.find(
      (c) => c.type === type || c.type === "BOTH" || (type === "PRODUCT" && c.type !== "SERVICE")
    );
    if (matched) {
      setCategoryId(matched.id);
    }
  };

  // Handle PIN code lookup
  const handlePincodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPincode(val);

    if (val.length === 6) {
      const match = lookupPincode(val);
      if (match) {
        setCity(match.city);
        setState(match.state);
        setPincodeAutoFilled(true);
      }
    } else {
      setPincodeAutoFilled(false);
    }
  };

  // Handle GSTIN input & auto-populate PAN if possible
  const handleGstinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    setGstin(val);

    if (val.length === 15) {
      const isValid = GSTIN_REGEX.test(val);
      setGstinValid(isValid);
      // GSTIN characters 3 to 12 (0-indexed: 2 to 12) is the 10-digit PAN
      if (isValid && !pan) {
        const extractedPan = val.substring(2, 12);
        setPan(extractedPan);
        setPanValid(PAN_REGEX.test(extractedPan));
      }
    } else {
      setGstinValid(null);
    }
  };

  // Handle PAN input
  const handlePanChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 10);
    setPan(val);

    if (val.length === 10) {
      setPanValid(PAN_REGEX.test(val));
    } else {
      setPanValid(null);
    }
  };

  // Handle File upload simulation
  const handleAddDocument = () => {
    if (!fileName) return;
    setDocsList((prev) => [
      ...prev,
      {
        type: docType,
        name: fileName,
        date: new Date().toLocaleDateString("en-IN"),
      },
    ]);
    setFileName("");
  };

  // Navigation & Validation per Step
  const handleNextStep = () => {
    setError(null);

    // Step 1 Validation
    if (currentStep === 1) {
      if (!legalName.trim()) {
        setError("Please enter your legal business name as per registration.");
        return;
      }
      if (!tradeName.trim()) {
        setTradeName(legalName);
      }
      setCurrentStep(2);
      return;
    }

    // Step 2 Validation (GSTIN & PAN)
    if (currentStep === 2) {
      const isGstinOk = GSTIN_REGEX.test(gstin.trim());
      const isPanOk = PAN_REGEX.test(pan.trim());

      setGstinValid(isGstinOk);
      setPanValid(isPanOk);

      if (!isGstinOk) {
        setError("Invalid GSTIN format. Must be 15 alphanumeric characters (e.g. 03AABCB1234A1Z5).");
        return;
      }
      if (!isPanOk) {
        setError("Invalid PAN format. Must be 10 characters (e.g. AABCB1234A).");
        return;
      }
      setCurrentStep(3);
      return;
    }

    // Step 3 Validation (Address & Pincode)
    if (currentStep === 3) {
      if (!pincode.trim() || pincode.length !== 6) {
        setError("Please enter a valid 6-digit Indian PIN code.");
        return;
      }
      if (!city.trim() || !state.trim()) {
        setError("Please specify the city and state for your business location.");
        return;
      }
      if (!addressLine.trim()) {
        setError("Please provide your registered street or industrial estate address.");
        return;
      }
      if (!contactPerson.trim()) {
        setError("Please specify the authorized contact person or director.");
        return;
      }
      setCurrentStep(4);
      return;
    }

    // Step 4 Validation (First Listing)
    if (currentStep === 4) {
      if (!listingTitle.trim()) {
        setError("Please enter a title for your first listing.");
        return;
      }
      if (listingType === "PRODUCT") {
        if (!priceMin || Number(priceMin) <= 0) {
          setError("Please specify a valid base price for your product.");
          return;
        }
      } else {
        if (!rateMin || Number(rateMin) <= 0) {
          setError("Please specify the starting service rate.");
          return;
        }
      }
      setCurrentStep(5);
      return;
    }
  };

  // Final Form Submission (Step 5)
  const handleSubmitOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!kycDeclaration) {
      setError("Please check the verification declaration before completing registration.");
      return;
    }

    setIsSubmitting(true);

    const selectedCategory = categories.find((c) => c.id === categoryId);

    const payload = {
      // Step 1
      businessName: legalName,
      tradeName: tradeName || legalName,
      businessType,
      yearEstablished: Number(yearEstablished) || 2026,
      description: businessDescription || `${tradeName || legalName} is a verified Indian ${businessType.toLowerCase().replace(/_/g, " ")}.`,

      // Step 2
      gstin: gstin.trim().toUpperCase(),
      pan: pan.trim().toUpperCase(),

      // Step 3
      pincode: pincode.trim(),
      city: city.trim(),
      state: state.trim(),
      address: addressLine.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),

      // Step 4
      firstListing: {
        title: listingTitle.trim(),
        type: listingType,
        categoryId: categoryId,
        categorySlug: selectedCategory?.slug || "general",
        categoryName: selectedCategory?.name || "General Goods & Services",
        description: listingDescription.trim() || `${listingTitle} offered by ${tradeName || legalName}.`,
        // Product specific
        priceMin: listingType === "PRODUCT" ? Number(priceMin) : undefined,
        priceMax: listingType === "PRODUCT" && priceMax ? Number(priceMax) : undefined,
        priceUnit: listingType === "PRODUCT" ? priceUnit : undefined,
        minOrderQuantity: listingType === "PRODUCT" ? Number(minOrderQuantity) || 1 : undefined,
        supplyCapacity: listingType === "PRODUCT" ? supplyCapacity : undefined,
        specifications:
          listingType === "PRODUCT"
            ? {
                Material: specMaterial,
                Origin: specOrigin,
              }
            : undefined,
        // Service specific
        rateMin: listingType === "SERVICE" ? Number(rateMin) : undefined,
        rateMax: listingType === "SERVICE" && rateMax ? Number(rateMax) : undefined,
        rateType: listingType === "SERVICE" ? rateType : undefined,
        serviceAreas:
          listingType === "SERVICE"
            ? serviceAreas
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [city],
        qualifications: listingType === "SERVICE" ? [qualifications] : [],
      },

      // Step 5
      documents: docsList.length > 0 ? docsList : [{ type: "GST_CERTIFICATE", name: "gst-certificate-pending.pdf", date: new Date().toISOString() }],
    };

    try {
      const response = await fetch("/api/seller/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to submit seller onboarding.");
      }

      setSuccessData(data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepTitles = [
    "1. Business Profile",
    "2. GST & PAN",
    "3. Location & Address",
    "4. First Listing",
    "5. KYC Verification",
  ];

  return (
    <div className="wizard-shell">
      <div className="wizard">
        {/* Intro */}
        <div className="wizard-intro">
          <span className="eyebrow" style={{ color: "var(--orange)", fontWeight: 800 }}>
            SELLER ENROLLMENT
          </span>
          <h1>Join Merchant of India</h1>
          <p>
            Expand your distribution footprint across India. Register in 5 straightforward steps
            and start receiving targeted B2B/B2C trade enquiries.
          </p>
        </div>

        {/* 5-Step Progress Bar */}
        <div className="progress-steps" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
          {stepTitles.map((title, idx) => {
            const stepNum = idx + 1;
            const isCompleted = successData ? true : stepNum < currentStep;
            const isActive = !successData && stepNum === currentStep;

            return (
              <div
                key={title}
                className={`progress-step ${isActive ? "active" : ""} ${isCompleted ? "complete" : ""}`}
              >
                <span>{isCompleted ? "✓" : stepNum}</span>
                <span className="hide-mobile" style={{ background: "transparent", width: "auto", height: "auto" }}>
                  {title.split(". ")[1]}
                </span>
              </div>
            );
          })}
        </div>

        {/* Success View */}
        {successData ? (
          <div className="wizard-card text-center" style={{ textAlign: "center", padding: "40px 24px" }}>
            <div
              style={{
                width: 72,
                height: 72,
                background: "#dcfce7",
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 20px",
                color: "#15803d",
              }}
            >
              <SvgIcon name="shield" size="lg" />
            </div>

            <h2 style={{ fontSize: 28, color: "var(--navy)", marginBottom: 12 }}>
              Onboarding Application Submitted!
            </h2>
            <p style={{ color: "#64748b", maxWidth: 540, margin: "0 auto 24px", fontSize: 15, lineHeight: 1.6 }}>
              Congratulations <strong>{successData.tradeName}</strong>! Your business profile and first listing have
              been submitted to the Merchant of India Moderation &amp; Trust Center.
            </p>

            <div
              className="review-grid"
              style={{
                maxWidth: 580,
                margin: "0 auto 32px",
                textAlign: "left",
                gridTemplateColumns: "1fr 1fr",
              }}
            >
              <div>
                <label>Legal Entity</label>
                <strong>{successData.businessName}</strong>
              </div>
              <div>
                <label>Verification Status</label>
                <span
                  style={{
                    display: "inline-block",
                    padding: "3px 8px",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    background: "#fef3c7",
                    color: "#92400e",
                  }}
                >
                  KYC PENDING REVIEW
                </span>
              </div>
              <div>
                <label>Application ID</label>
                <strong style={{ fontFamily: "monospace" }}>{successData.verificationId}</strong>
              </div>
              <div>
                <label>Catalog Listing</label>
                <strong>{successData.listing?.title || "Pending Moderation"}</strong>
              </div>
            </div>

            <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/seller">
                <button className="btn primary" style={{ minWidth: 200 }}>
                  Go to Seller Dashboard
                </button>
              </Link>
              <Link href={`/suppliers/${successData.businessSlug}`}>
                <button className="btn outline">View Storefront Preview</button>
              </Link>
            </div>
          </div>
        ) : (
          /* Multi-Step Form Card */
          <div className="wizard-card">
            {error && (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  padding: "12px 16px",
                  borderRadius: 10,
                  fontSize: 14,
                  marginBottom: 24,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span style={{ fontWeight: 800 }}>Notice:</span>
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1: Business Details */}
            {currentStep === 1 && (
              <div>
                <h2>Step 1: Business Profile &amp; Entity Type</h2>
                <p className="subtitle">
                  Specify your legal registered business details and operational nature.
                </p>

                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label>Legal Business Name (as per registration / GST) *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Bharat Fasteners & Alloys Private Limited"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    required
                  />
                  <small style={{ color: "#8a96a5", fontSize: 11, marginTop: 4, display: "block" }}>
                    Must match exactly as written on your official GST/PAN certificate.
                  </small>
                </div>

                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label>Trade / Brand Name (displayed to buyers)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Bharat Fasteners"
                    value={tradeName}
                    onChange={(e) => setTradeName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ marginBottom: 20 }}>
                  <div className="form-group">
                    <label>Business Type *</label>
                    <select
                      className="form-control"
                      value={businessType}
                      onChange={(e) =>
                        setBusinessType(
                          e.target.value as "MANUFACTURER" | "WHOLESALER" | "DISTRIBUTOR" | "RETAILER" | "SERVICE_PROVIDER"
                        )
                      }
                    >
                      <option value="MANUFACTURER">Manufacturer (Factory / Production)</option>
                      <option value="WHOLESALER">Wholesaler / Bulk Trader</option>
                      <option value="DISTRIBUTOR">Distributor / Stockist</option>
                      <option value="RETAILER">Commercial Retailer</option>
                      <option value="SERVICE_PROVIDER">Professional Service Provider</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Year Established</label>
                    <input
                      type="number"
                      className="form-control"
                      placeholder="e.g. 2014"
                      value={yearEstablished}
                      onChange={(e) => setYearEstablished(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Business Overview / Short Description</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Describe your capabilities, manufacturing facility, or specializations..."
                    value={businessDescription}
                    onChange={(e) => setBusinessDescription(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* STEP 2: GSTIN & PAN Verification */}
            {currentStep === 2 && (
              <div>
                <h2>Step 2: GSTIN &amp; PAN Submission</h2>
                <p className="subtitle">
                  Indian tax credentials ensure trust and unlock direct buyer enquiries.
                </p>

                <div className="form-group" style={{ marginBottom: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <label>GSTIN (15 Alphanumeric Characters) *</label>
                    {gstinValid === true && (
                      <span style={{ color: "#16a34a", fontSize: 12, fontWeight: 700 }}>✓ Valid GSTIN Format</span>
                    )}
                    {gstinValid === false && (
                      <span style={{ color: "#dc2626", fontSize: 12, fontWeight: 700 }}>✕ Invalid Format</span>
                    )}
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    style={{
                      letterSpacing: "0.08em",
                      fontFamily: "monospace",
                      borderColor: gstinValid === false ? "#dc2626" : gstinValid === true ? "#16a34a" : undefined,
                    }}
                    placeholder="e.g. 03AABCB1234A1Z5"
                    maxLength={15}
                    value={gstin}
                    onChange={handleGstinChange}
                  />
                  <small style={{ color: "#8a96a5", fontSize: 11, marginTop: 4, display: "block" }}>
                    Standard 15-character GST identification number. Entering a valid GSTIN auto-fills your PAN.
                  </small>
                </div>

                <div className="form-group" style={{ marginBottom: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <label>Permanent Account Number (PAN) *</label>
                    {panValid === true && (
                      <span style={{ color: "#16a34a", fontSize: 12, fontWeight: 700 }}>✓ Valid PAN Format</span>
                    )}
                    {panValid === false && (
                      <span style={{ color: "#dc2626", fontSize: 12, fontWeight: 700 }}>✕ Invalid Format</span>
                    )}
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    style={{
                      letterSpacing: "0.08em",
                      fontFamily: "monospace",
                      borderColor: panValid === false ? "#dc2626" : panValid === true ? "#16a34a" : undefined,
                    }}
                    placeholder="e.g. AABCB1234A"
                    maxLength={10}
                    value={pan}
                    onChange={handlePanChange}
                  />
                  <small style={{ color: "#8a96a5", fontSize: 11, marginTop: 4, display: "block" }}>
                    10-digit income tax PAN of the enterprise or proprietor.
                  </small>
                </div>

                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 12,
                    padding: 16,
                    fontSize: 13,
                    color: "#475569",
                  }}
                >
                  <p style={{ margin: 0 }}>
                    <strong>Note:</strong> Validated GSTINs gain the &ldquo;Verified Supplier&rdquo; badge on product
                    searches and are prioritized by high-volume corporate procurement managers.
                  </p>
                </div>
              </div>
            )}

            {/* STEP 3: Registered Address & Location Lookup */}
            {currentStep === 3 && (
              <div>
                <h2>Step 3: Registered Location &amp; Contact Person</h2>
                <p className="subtitle">
                  Enter your 6-digit Indian PIN code to automatically resolve your State and City.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" style={{ marginBottom: 20 }}>
                  <div className="form-group">
                    <label>PIN Code *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 141003"
                      maxLength={6}
                      value={pincode}
                      onChange={handlePincodeChange}
                    />
                    {pincodeAutoFilled && (
                      <span style={{ color: "#16a34a", fontSize: 11, fontWeight: 700, marginTop: 4, display: "block" }}>
                        ✓ Location Detected
                      </span>
                    )}
                  </div>

                  <div className="form-group">
                    <label>City / District *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Ludhiana"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>State *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Punjab"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label>Factory / Registered Office Street Address *</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Plot / Shed number, Industrial Area Phase, Landmark..."
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="form-group">
                    <label>Authorized Contact Person *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Harpreet Singh"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Business Mobile Number</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="+91 98140 12345"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Official Email</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="sales@company.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: First Listing Creation (Product vs Service) */}
            {currentStep === 4 && (
              <div>
                <h2>Step 4: Create Your First Listing</h2>
                <p className="subtitle">
                  Showcase an initial product or commercial service to be indexed on the marketplace.
                </p>

                {/* Switch between Product and Service */}
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    marginBottom: 24,
                    background: "#f1f5f9",
                    padding: 4,
                    borderRadius: 12,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleListingTypeChange("PRODUCT")}
                    style={{
                      flex: 1,
                      padding: "10px 16px",
                      borderRadius: 8,
                      border: 0,
                      fontWeight: 700,
                      fontSize: 14,
                      background: listingType === "PRODUCT" ? "#fff" : "transparent",
                      color: listingType === "PRODUCT" ? "var(--navy)" : "#64748b",
                      boxShadow: listingType === "PRODUCT" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <SvgIcon name="bag" size="sm" /> Product (Goods, Machinery, Raw Materials)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleListingTypeChange("SERVICE")}
                    style={{
                      flex: 1,
                      padding: "10px 16px",
                      borderRadius: 8,
                      border: 0,
                      fontWeight: 700,
                      fontSize: 14,
                      background: listingType === "SERVICE" ? "#fff" : "transparent",
                      color: listingType === "SERVICE" ? "var(--navy)" : "#64748b",
                      boxShadow: listingType === "SERVICE" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <SvgIcon name="briefcase" size="sm" /> Service (Consulting, Maintenance, EPC)
                  </button>
                </div>

                <div className="form-group" style={{ marginBottom: 18 }}>
                  <label>{listingType === "PRODUCT" ? "Product Title *" : "Service Title *"}</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={
                      listingType === "PRODUCT"
                        ? "e.g. Stainless Steel SS-304 Heavy Duty Fasteners & Hex Bolts"
                        : "e.g. Commercial Solar Rooftop EPC & Maintenance"
                    }
                    value={listingTitle}
                    onChange={(e) => setListingTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ marginBottom: 18 }}>
                  <div className="form-group">
                    <label>Category *</label>
                    <select
                      className="form-control"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{listingType === "PRODUCT" ? "Price / Unit (₹) *" : "Service Rate (₹) *"}</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Min Price"
                        value={listingType === "PRODUCT" ? priceMin : rateMin}
                        onChange={(e) =>
                          listingType === "PRODUCT" ? setPriceMin(e.target.value) : setRateMin(e.target.value)
                        }
                      />
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Max Price (opt)"
                        value={listingType === "PRODUCT" ? priceMax : rateMax}
                        onChange={(e) =>
                          listingType === "PRODUCT" ? setPriceMax(e.target.value) : setRateMax(e.target.value)
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Product-Specific Inputs */}
                {listingType === "PRODUCT" && (
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: 16,
                      borderRadius: 12,
                      border: "1px solid #e2e8f0",
                      marginBottom: 18,
                    }}
                  >
                    <h4 style={{ fontSize: 13, fontWeight: 800, color: "#334155", marginBottom: 12 }}>
                      Product Specifications &amp; Minimum Order Quantity (MOQ)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="form-group">
                        <label>Pricing Unit</label>
                        <select
                          className="form-control"
                          value={priceUnit}
                          onChange={(e) => setPriceUnit(e.target.value)}
                        >
                          <option value="piece">Per Piece</option>
                          <option value="kg">Per Kilogram (Kg)</option>
                          <option value="metric ton">Per Metric Ton</option>
                          <option value="meter">Per Meter</option>
                          <option value="set">Per Set</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Minimum Order Quantity (MOQ)</label>
                        <input
                          type="number"
                          className="form-control"
                          placeholder="e.g. 100"
                          value={minOrderQuantity}
                          onChange={(e) => setMinOrderQuantity(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label>Supply Capacity</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. 50 Tons / Month"
                          value={supplyCapacity}
                          onChange={(e) => setSupplyCapacity(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ marginTop: 12 }}>
                      <div className="form-group">
                        <label>Specification: Material Grade</label>
                        <input
                          type="text"
                          className="form-control"
                          value={specMaterial}
                          onChange={(e) => setSpecMaterial(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Specification: Country of Origin</label>
                        <input
                          type="text"
                          className="form-control"
                          value={specOrigin}
                          onChange={(e) => setSpecOrigin(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Service-Specific Inputs */}
                {listingType === "SERVICE" && (
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: 16,
                      borderRadius: 12,
                      border: "1px solid #e2e8f0",
                      marginBottom: 18,
                    }}
                  >
                    <h4 style={{ fontSize: 13, fontWeight: 800, color: "#334155", marginBottom: 12 }}>
                      Service Coverage &amp; Rate Structure
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="form-group">
                        <label>Rate Type</label>
                        <select
                          className="form-control"
                          value={rateType}
                          onChange={(e) =>
                            setRateType(e.target.value as "FIXED" | "HOURLY" | "PER_DAY" | "ON_INSPECTION")
                          }
                        >
                          <option value="FIXED">Fixed Project Rate</option>
                          <option value="HOURLY">Hourly Rate</option>
                          <option value="PER_DAY">Per Day Rate</option>
                          <option value="ON_INSPECTION">Estimate on Inspection</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Service Area / Operational Cities</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. Delhi NCR, Ludhiana, Chandigarh"
                          value={serviceAreas}
                          onChange={(e) => setServiceAreas(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginTop: 12 }}>
                      <label>Credentials &amp; Certifications</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. ISO 9001, MSME ZED Gold, Licensed Electrical Contractor"
                        value={qualifications}
                        onChange={(e) => setQualifications(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label>Listing Description</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Provide technical specifics, packaging info, warranty, or delivery timelines..."
                    value={listingDescription}
                    onChange={(e) => setListingDescription(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* STEP 5: Document Submission / KYC Verification */}
            {currentStep === 5 && (
              <form onSubmit={handleSubmitOnboarding}>
                <h2>Step 5: KYC Verification &amp; Document Submission</h2>
                <p className="subtitle">
                  Upload official business proof to earn the verified badge and finish onboarding.
                </p>

                {/* Summary Box */}
                <div
                  className="review-grid"
                  style={{ marginBottom: 24, gridTemplateColumns: "1fr 1fr" }}
                >
                  <div>
                    <label>Enterprise Name</label>
                    <strong>{tradeName || legalName}</strong>
                  </div>
                  <div>
                    <label>GSTIN / PAN</label>
                    <strong style={{ fontFamily: "monospace" }}>
                      {gstin} / {pan}
                    </strong>
                  </div>
                  <div>
                    <label>Location</label>
                    <strong>
                      {city}, {state} ({pincode})
                    </strong>
                  </div>
                  <div>
                    <label>First Listing</label>
                    <strong>
                      {listingTitle} ({listingType})
                    </strong>
                  </div>
                </div>

                {/* Document Upload Area */}
                <div
                  style={{
                    border: "1px dashed #cbd5e1",
                    borderRadius: 14,
                    padding: 20,
                    background: "#f8fafc",
                    marginBottom: 24,
                  }}
                >
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: "#334155", marginBottom: 10 }}>
                    Attach Verification Document
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="form-group">
                      <label>Document Type</label>
                      <select
                        className="form-control"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                      >
                        <option value="GST_CERTIFICATE">GST Registration Certificate (Form REG-06)</option>
                        <option value="PAN_CARD">Company PAN Card</option>
                        <option value="UDYAM_AADHAAR">MSME / Udyam Registration</option>
                        <option value="SHOP_ESTABLISHMENT">Shop &amp; Establishment Act License</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Document File Name / Ref</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. gst_reg_06_signed.pdf"
                        value={fileName}
                        onChange={(e) => setFileName(e.target.value)}
                      />
                    </div>

                    <div style={{ display: "flex", alignItems: "flex-end" }}>
                      <button
                        type="button"
                        className="btn outline"
                        style={{ width: "100%", height: 42 }}
                        onClick={handleAddDocument}
                        disabled={!fileName.trim()}
                      >
                        + Attach File
                      </button>
                    </div>
                  </div>

                  {/* Attached Docs List */}
                  {docsList.length > 0 && (
                    <div style={{ marginTop: 14, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>
                        Attached Files ({docsList.length}):
                      </span>
                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, color: "#334155" }}>
                        {docsList.map((d, i) => (
                          <li key={i} style={{ marginBottom: 4 }}>
                            <strong>{d.type.replace(/_/g, " ")}:</strong> {d.name} ({d.date})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* KYC Declaration */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    marginBottom: 24,
                    padding: 16,
                    background: "#fffbeb",
                    border: "1px solid #fef3c7",
                    borderRadius: 12,
                  }}
                >
                  <input
                    type="checkbox"
                    id="kyc-check"
                    checked={kycDeclaration}
                    onChange={(e) => setKycDeclaration(e.target.checked)}
                    style={{ marginTop: 4, width: 18, height: 18, cursor: "pointer" }}
                    required
                  />
                  <label htmlFor="kyc-check" style={{ fontSize: 12, color: "#78350f", cursor: "pointer", lineHeight: 1.5 }}>
                    I hereby declare that I am the authorized representative of <strong>{legalName || "this entity"}</strong>{" "}
                    and that the submitted GSTIN (<strong>{gstin}</strong>) and operational details are accurate and
                    authentic under the Information Technology Act &amp; Indian Trade Regulations.
                  </label>
                </div>

                {/* Submit button inside form */}
                <div className="wizard-actions">
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => setCurrentStep(4)}
                    disabled={isSubmitting}
                  >
                    Back to Step 4
                  </button>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={isSubmitting || !kycDeclaration}
                    style={{ minWidth: 220 }}
                  >
                    {isSubmitting ? "Submitting Application..." : "Submit KYC & Finish"}
                  </button>
                </div>
              </form>
            )}

            {/* Step Navigation Actions for Steps 1 through 4 */}
            {currentStep < 5 && (
              <div className="wizard-actions">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => {
                      setError(null);
                      setCurrentStep(currentStep - 1);
                    }}
                  >
                    Back
                  </button>
                ) : (
                  <Link href="/seller">
                    <button type="button" className="btn outline">
                      Cancel
                    </button>
                  </Link>
                )}

                <button type="button" className="btn primary" onClick={handleNextStep}>
                  Continue to Step {currentStep + 1}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
