import { NextRequest, NextResponse } from "next/server";
import { ADMIN_VERIFICATIONS, ADMIN_AUDIT_LOGS, AdminAuditLog } from "@/data/adminStore";
import { PREVIEW_SUPPLIERS, PREVIEW_PRODUCTS } from "@/data/previewCatalog";
import { SEED_LISTINGS } from "@/data/listings";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");

  if (type === "logs") {
    return NextResponse.json({
      success: true,
      data: ADMIN_AUDIT_LOGS,
    });
  }

  return NextResponse.json({
    success: true,
    data: ADMIN_VERIFICATIONS,
    meta: {
      total: ADMIN_VERIFICATIONS.length,
      pending: ADMIN_VERIFICATIONS.filter((v) => v.status === "PENDING").length,
      verified: ADMIN_VERIFICATIONS.filter((v) => v.status === "VERIFIED").length,
      rejected: ADMIN_VERIFICATIONS.filter((v) => v.status === "REJECTED").length,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, action, rejectionReason } = body; // action: "VERIFY" | "REJECT"

    const app = ADMIN_VERIFICATIONS.find((v) => v.id === id);
    if (!app) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Application not found" } },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();

    if (action === "VERIFY") {
      app.status = "VERIFIED";
      app.verifiedAt = now;
      delete app.rejectionReason;

      // 1. Synchronize PREVIEW_SUPPLIERS if present
      const normName = app.businessName.toLowerCase().trim();
      const sup = PREVIEW_SUPPLIERS.find(
        (s) =>
          s.id === app.id ||
          s.name.toLowerCase().trim() === normName ||
          normName.includes(s.name.toLowerCase().trim()) ||
          s.name.toLowerCase().trim().includes(normName)
      );

      if (sup) {
        sup.verified = true;
      } else {
        // Add or ensure supplier exists in PREVIEW_SUPPLIERS with verified: true
        const initials = app.businessName
          .split(" ")
          .slice(0, 2)
          .map((w: string) => w[0]?.toUpperCase() || "")
          .join("") || "MI";

        PREVIEW_SUPPLIERS.unshift({
          id: `biz-${app.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: app.businessName,
          initials,
          area: `${app.city}, ${app.state}`,
          type: app.businessType.charAt(0) + app.businessType.slice(1).toLowerCase().replace(/_/g, " "),
          rating: "5.0",
          reviews: 1,
          response: "100%",
          year: 2026,
          verified: true,
          description: `Verified Indian enterprise in ${app.city}, ${app.state}. GSTIN: ${app.gstin}`,
        });
      }

      // 2. Synchronize PREVIEW_PRODUCTS
      for (const p of PREVIEW_PRODUCTS) {
        if (
          p.supplier.toLowerCase().trim() === normName ||
          normName.includes(p.supplier.toLowerCase().trim()) ||
          (sup && p.sid === sup.id)
        ) {
          p.verified = true;
        }
      }

      // 3. Synchronize SEED_LISTINGS
      for (const l of SEED_LISTINGS) {
        if (
          l.businessName.toLowerCase().trim() === normName ||
          normName.includes(l.businessName.toLowerCase().trim()) ||
          l.businessId === app.id
        ) {
          l.businessVerification = "VERIFIED";
        }
      }

      // 4. Log to ADMIN_AUDIT_LOGS
      const auditEntry: AdminAuditLog = {
        id: `log-${Date.now()}`,
        timestamp: now,
        action: "SELLER_VERIFY_APPROVED",
        entityType: "BusinessProfile",
        entityId: app.id,
        entityName: app.businessName,
        actor: "Admin (admin@merchantofindia.com)",
        details: `Approved verification for "${app.businessName}". GSTIN: ${app.gstin}, PAN: ${app.pan}. Granted Green Verified Supplier Badge.`,
      };
      ADMIN_AUDIT_LOGS.unshift(auditEntry);
    } else if (action === "REJECT") {
      const reason = rejectionReason?.trim() || "GSTIN / PAN documentation mismatch or incomplete identity proof.";
      app.status = "REJECTED";
      app.rejectionReason = reason;

      // Revoke badge in preview catalogs if previously marked
      const normName = app.businessName.toLowerCase().trim();
      for (const sup of PREVIEW_SUPPLIERS) {
        if (
          sup.name.toLowerCase().trim() === normName ||
          normName.includes(sup.name.toLowerCase().trim())
        ) {
          sup.verified = false;
        }
      }

      for (const p of PREVIEW_PRODUCTS) {
        if (
          p.supplier.toLowerCase().trim() === normName ||
          normName.includes(p.supplier.toLowerCase().trim())
        ) {
          p.verified = false;
        }
      }

      for (const l of SEED_LISTINGS) {
        if (
          l.businessName.toLowerCase().trim() === normName ||
          normName.includes(l.businessName.toLowerCase().trim())
        ) {
          l.businessVerification = "UNVERIFIED";
        }
      }

      // Log to ADMIN_AUDIT_LOGS
      const auditEntry: AdminAuditLog = {
        id: `log-${Date.now()}`,
        timestamp: now,
        action: "SELLER_VERIFY_REJECTED",
        entityType: "BusinessProfile",
        entityId: app.id,
        entityName: app.businessName,
        actor: "Admin (admin@merchantofindia.com)",
        details: `Rejected verification for "${app.businessName}". Reason: ${reason}`,
      };
      ADMIN_AUDIT_LOGS.unshift(auditEntry);
    }

    return NextResponse.json({
      success: true,
      data: app,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Moderation action failed", details: String(error) } },
      { status: 500 }
    );
  }
}
