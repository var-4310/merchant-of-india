import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/auth/session";
import { prisma, getActiveDataAdapter } from "@/lib/db";
import { PREVIEW_PRODUCTS, PREVIEW_SUPPLIERS } from "@/data/previewCatalog";
import { ADMIN_AUDIT_LOGS } from "@/data/adminStore";

/**
 * [Phase 2] POST /api/listings/[id]/reveal-contact
 *
 * Checks active authenticated session.
 * - If unauthenticated: returns 401 UNAUTHORIZED (Contact Shield).
 * - If authenticated: reveals seller contact info, records an unlock entry in AuditLog,
 *   and increments the seller's lead counter / audit trail.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const sessionCookie = request.cookies.get("mo_session")?.value;
    const session = sessionCookie ? verifySessionToken(sessionCookie) : null;

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required. Please verify your mobile phone to unlock verified supplier contact details.",
          },
        },
        { status: 401 }
      );
    }

    const adapter = getActiveDataAdapter();

    if (adapter === "postgres") {
      try {
        const listing = await prisma.listing.findUnique({
          where: { id },
          include: {
            business: {
              include: { user: true },
            },
          },
        });

        if (listing && listing.business) {
          // Record explicit audit log entry
          await prisma.auditLog.create({
            data: {
              action: "SELLER_CONTACT_UNLOCKED",
              userId: session.id,
              entityType: "Listing",
              entityId: listing.id,
              metadata: {
                businessId: listing.businessId,
                businessName: listing.business.businessName,
                buyerName: session.fullName,
                buyerPhone: session.phoneNumber,
              },
            },
          });

          // Bump views/leads counter on the listing
          await prisma.listing.update({
            where: { id: listing.id },
            data: { viewsCount: { increment: 1 } },
          });

          return NextResponse.json({
            success: true,
            data: {
              contactShielded: false,
              supplierName: listing.business.businessName,
              phone: listing.business.user?.phoneNumber || "+919814012345",
              email: listing.business.user?.email || "sales@company.in",
              address: `${listing.business.city}, ${listing.business.state}`,
              unlockedAt: new Date().toISOString(),
              unlockedBy: session.fullName,
            },
          });
        }
      } catch (dbErr) {
        console.warn("[api/reveal-contact] Database lookup failed, falling back to preview catalog", dbErr);
      }
    }

    // In-memory / Preview catalog lookup fallback
    const product = PREVIEW_PRODUCTS.find((p) => p.id === id);
    const supplier = product ? PREVIEW_SUPPLIERS.find((s) => s.id === product.sid) : null;

    if (!product || !supplier) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Listing not found" } },
        { status: 404 }
      );
    }

    // Record in-memory audit log
    ADMIN_AUDIT_LOGS.unshift({
      id: "log-" + Date.now(),
      timestamp: "Just now",
      action: "SELLER_CONTACT_UNLOCKED",
      actor: session.fullName,
      entityType: "Listing",
      entityId: product.id,
      entityName: product.title,
      details: `Contact details revealed to buyer ${session.fullName} (${session.phoneNumber})`,
    });

    return NextResponse.json({
      success: true,
      data: {
        contactShielded: false,
        supplierName: supplier.name,
        phone: "+919814012345",
        email: "sales@" + supplier.id + ".in",
        address: supplier.area,
        unlockedAt: new Date().toISOString(),
        unlockedBy: session.fullName,
      },
    });
  } catch (error) {
    console.error("[api/reveal-contact] Error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to reveal contact" } },
      { status: 500 }
    );
  }
}
