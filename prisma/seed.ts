import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import { SEED_CATEGORIES } from "../src/data/categories";
import { PREVIEW_CATEGORIES, PREVIEW_PRODUCTS, PREVIEW_SUPPLIERS } from "../src/data/previewCatalog";
import { SEED_LISTINGS } from "../src/data/listings";
import { INDIAN_STATES_AND_UTS } from "../src/data/locations";
import {
  IN_MEMORY_RFQS,
  IN_MEMORY_QUOTATIONS,
  IN_MEMORY_CONVERSATIONS,
  IN_MEMORY_MESSAGES,
} from "../src/data/rfq/store";
import { ADMIN_VERIFICATIONS } from "../src/data/adminStore";

/**
 * Merchant of India - Comprehensive Master Database Seeder
 * Populates:
 * 1. Indian States & Location references
 * 2. Hierarchical Category Taxonomy (with translations & subcategories)
 * 3. Seed Users (Buyers, Sellers, Admins)
 * 4. Verified and Pending Supplier Business Profiles & KYC Verification Documents
 * 5. Unified Product & Service Catalog Listings
 * 6. Buyer RFQs (Buy Requirements)
 * 7. Seller Quotations with GST calculations
 * 8. Verification Audit Logs & Initial Reviews
 *
 * Supports both PostgreSQL (Supabase/Neon/RDS) and Local SQLite development fallback.
 *
 * Adapter resolution:
 * - `USE_SQLITE=true`        → always seed the local SQLite bundle (prisma/dev.db).
 * - PostgreSQL DATABASE_URL  → seed the live PostgreSQL database (default).
 * - No usable DATABASE_URL   → auto-provision and seed the SQLite bundle.
 */

/**
 * Minimal dotenv-style `.env` loader (dependency-free, set-if-unset).
 * `tsx prisma/seed.ts` (npm run db:seed / npx prisma db seed) does NOT load
 * `.env` the way the Prisma CLI does, so without this the PostgreSQL URL is
 * missing and the seeder silently runs against the SQLite fallback bundle.
 * Pre-existing environment variables always win over `.env` values.
 */
function loadRootEnvFile(explicitPath?: string) {
  const envPath = explicitPath || path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return 0;
  try {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    let applied = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      // Strip inline comments and one level of surrounding quotes.
      const hash = value.indexOf(" #");
      if (value.startsWith('"') || value.startsWith("'")) {
        const quote = value[0];
        const end = value.indexOf(quote, 1);
        if (end > 0) value = value.slice(1, end);
      } else if (hash >= 0) {
        value = value.slice(0, hash).trim();
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
        applied += 1;
      }
    }
    return applied;
  } catch {
    return 0;
  }
}

async function getDatabaseClient() {
  loadRootEnvFile();

  const rootDir = process.cwd();
  const dbUrl = process.env.DATABASE_URL || "";
  const isPostgres =
    (dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://")) &&
    process.env.USE_SQLITE !== "true";
  const displayUrl = dbUrl.replace(/:[^:@]*@/, ":***@");

  if (isPostgres) {
    try {
      const { PrismaClient } = await import("@prisma/client");
      const client = new PrismaClient();
      await client.$connect();
      console.log("📡  Connected to PostgreSQL database:", displayUrl);
      return { client, isSqlite: false };
    } catch {
      console.log("⚠️  Could not connect to PostgreSQL ('" + displayUrl + "').");
      console.log("🔄  Falling back to Local SQLite database...");
    }
  }

  // Ensure local SQLite is initialized
  const sqliteDbPath = path.join(rootDir, "prisma/dev.db");
  const sqliteClientDir = path.join(rootDir, "prisma/sqlite-client");

  if (!fs.existsSync(sqliteDbPath) || !fs.existsSync(sqliteClientDir)) {
    console.log("⚙️  Local SQLite DB or client not found. Running auto-provisioning...");
    execSync("npx tsx scripts/setup-local-db.ts", { stdio: "inherit" });
  }

  const req = eval("require");
  const { PrismaClient: SqliteClient } = req(path.join(rootDir, "prisma/sqlite-client"));
  const client = new SqliteClient({
    datasources: {
      db: { url: `file:${path.resolve(sqliteDbPath)}` },
    },
  });
  console.log("📦  Connected to Local SQLite database: prisma/dev.db");
  return { client, isSqlite: true };
}

function stringifyIfSqlite(data: unknown, isSqlite: boolean) {
  if (isSqlite) {
    return typeof data === "string" ? data : JSON.stringify(data);
  }
  return data;
}

async function seed() {
  console.log("🚀  Starting Merchant of India Database Seeding...");
  const { client: prisma, isSqlite } = await getDatabaseClient();

  try {
    // ----------------------------------------------------
    // 1. CLEAN EXISTING DATA (IN REVERSE DEPENDENCY ORDER)
    // ----------------------------------------------------
    console.log("🧹  Cleaning existing records...");
    await prisma.auditLog.deleteMany();
    await prisma.savedListing.deleteMany();
    await prisma.review.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.verificationDoc.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.message.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.quotation.deleteMany();
    await prisma.buyRequirement.deleteMany();
    await prisma.enquiry.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.businessProfile.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();

    // ----------------------------------------------------
    // 2. SEED SYSTEM ADMIN & SPECIAL ACCOUNTS
    // ----------------------------------------------------
    console.log("👤  Seeding System Admin & Operations Users...");
    const adminUser = await prisma.user.create({
      data: {
        id: "usr_admin_master",
        phoneNumber: "+919800000001",
        phoneVerified: true,
        email: "admin@merchantofindia.com",
        emailVerified: true,
        fullName: "Platform Administrator (Merchant of India)",
        role: "ADMIN",
        isActive: true,
      },
    });

    const buyerUser = await prisma.user.create({
      data: {
        id: "usr_buyer_delhi",
        phoneNumber: "+919811122233",
        phoneVerified: true,
        email: "procurement@precisiontools.in",
        emailVerified: true,
        fullName: "Rajiv Sharma (Precision Tools Pvt Ltd)",
        role: "BUYER",
        isActive: true,
      },
    });

    // ----------------------------------------------------
    // 3. SEED CATEGORIES (HIERARCHY WITH SUB-CATEGORIES)
    // ----------------------------------------------------
    console.log("📂  Seeding Category Taxonomy...");
    const categoryMap = new Map<string, string>(); // slug -> id

    // Additional categories present in product catalog
    const allPreviewCategoryNames = [
      ...PREVIEW_CATEGORIES.map((c) => c.name),
      "Packaging",
      "Chemicals",
    ];

    for (const catName of allPreviewCategoryNames) {
      const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (!categoryMap.has(slug)) {
        const cat = await prisma.category.create({
          data: {
            name: catName,
            slug,
            icon: catName.toLowerCase(),
            description: `All wholesale ${catName.toLowerCase()} products, industrial equipment, and certified commercial services.`,
          },
        });
        categoryMap.set(slug, cat.id);
        categoryMap.set(catName.toLowerCase(), cat.id);
      }
    }

    // Seed detailed engineering categories & subcategories from SEED_CATEGORIES
    for (const catNode of SEED_CATEGORIES) {
      let parentId = categoryMap.get(catNode.slug);
      if (!parentId) {
        const parent = await prisma.category.create({
          data: {
            id: catNode.id,
            name: catNode.name,
            slug: catNode.slug,
            description: catNode.description,
            icon: "box",
          },
        });
        parentId = parent.id;
        categoryMap.set(catNode.slug, parent.id);
        categoryMap.set(catNode.name.toLowerCase(), parent.id);
      }

      for (const sub of catNode.subcategories) {
        const existing = await prisma.category.findUnique({ where: { slug: sub.slug } });
        if (!existing) {
          const subCat = await prisma.category.create({
            data: {
              id: sub.id,
              name: sub.name,
              slug: sub.slug,
              parentId: parentId,
              description: `${sub.name} wholesale supply and service providers across India.`,
            },
          });
          categoryMap.set(sub.slug, subCat.id);
          categoryMap.set(sub.name.toLowerCase(), subCat.id);
        }
      }
    }

    // Fallback industrial category
    if (!categoryMap.has("industrial-machinery-tools")) {
      const fb = await prisma.category.create({
        data: {
          id: "cat-machinery",
          name: "Industrial Machinery & Tools",
          slug: "industrial-machinery-tools",
          description: "Heavy machinery, CNC equipment, and workshop supplies.",
        },
      });
      categoryMap.set("industrial-machinery-tools", fb.id);
    }

    // ----------------------------------------------------
    // 4. SEED SUPPLIERS, BUSINESS PROFILES & VERIFICATION
    // ----------------------------------------------------
    console.log("🏢  Seeding Verified & Active Business Profiles...");
    const supplierProfileMap = new Map<string, string>(); // sid -> businessProfile.id

    // Combine preview suppliers, additional product suppliers and admin verifications
    const suppliersData = [
      ...PREVIEW_SUPPLIERS,
      {
        id: "primepack-industries",
        name: "PrimePack Industries",
        initials: "PI",
        area: "Ahmedabad, Gujarat",
        type: "Manufacturer",
        rating: "4.4",
        reviews: 87,
        response: "88%",
        year: 2018,
        verified: false,
        description: "Customized corrugated shipping packaging boxes with flexographic printing capabilities.",
      },
      {
        id: "chemsafe-solutions",
        name: "ChemSafe Solutions",
        initials: "CS",
        area: "Pune, Maharashtra",
        type: "Manufacturer",
        rating: "4.3",
        reviews: 55,
        response: "90%",
        year: 2016,
        verified: true,
        description: "Industrial cleaning chemicals, degreasers, and solvent solutions with MSDS compliance.",
      },
      {
        id: "biz-bharat-fasteners",
        name: "Bharat Fasteners & Alloys Ltd.",
        initials: "BF",
        area: "Ludhiana, Punjab",
        type: "Manufacturer",
        rating: "4.9",
        reviews: 310,
        response: "98%",
        year: 2008,
        verified: true,
        description: "Specialized manufacturer of ASTM Grade 8.8 and SS-304/316 tensile fasteners for automotive and infra.",
      },
      {
        id: "biz-suryashakti",
        name: "SuryaShakti Green Power Solutions",
        initials: "SG",
        area: "Ahmedabad, Gujarat",
        type: "Service Provider",
        rating: "4.8",
        reviews: 145,
        response: "96%",
        year: 2017,
        verified: true,
        description: "Turnkey commercial and rooftop solar EPC engineering with government net metering approvals.",
      },
      {
        id: "biz-deccan-paper",
        name: "Deccan Paper Crafts & Packaging",
        initials: "DP",
        area: "Hyderabad, Telangana",
        type: "Manufacturer",
        rating: "4.7",
        reviews: 89,
        response: "94%",
        year: 2015,
        verified: true,
        description: "Heavy-duty 5-ply export quality corrugated carton box manufacturer with multi-color printing.",
      },
      {
        // Required by the seeded quotation `quo-203` (quotations.seller_business_id
        // foreign key). Also closes the Ludhiana supplier gap referenced by
        // docs/ARCHITECTURE.md ("Business Profiles: ... Ludhiana ...").
        id: "biz-ludhiana-steel-traders",
        name: "Ludhiana Steel Traders",
        initials: "LS",
        area: "Ludhiana, Punjab",
        type: "Distributor",
        rating: "4.2",
        reviews: 63,
        response: "85%",
        year: 2012,
        verified: false,
        description: "MS/SS steel bars, plates and industrial fastener distribution with same-day Punjab dispatch.",
      },
    ];

    // Dedup by id
    const uniqueSuppliers = Array.from(new Map(suppliersData.map((s) => [s.id, s])).values());

    for (const sup of uniqueSuppliers) {
      const areaParts = sup.area.split(",").map((s) => s.trim());
      const city = areaParts[0] || "Mumbai";
      const state = areaParts[1] || "Maharashtra";

      // Corresponding Admin verification info if present
      const adminMatch = ADMIN_VERIFICATIONS.find((v) => v.businessName === sup.name);
      const gstin = adminMatch?.gstin || "27AABCT" + Math.floor(1000 + Math.random() * 9000) + "A1Z5";
      const pan = adminMatch?.pan || gstin.slice(2, 12);
      const isVerified = sup.verified;

      // 1. Create seller User account. Phones are capped to admin-registered
      // contacts, otherwise derived DETERMINISTICALLY from the supplier id —
      // a `Math.random()` phone would change on every reseed and break pinned
      // regression literals + notify lookups (Phase-1.5 lesson).
      const sellerPhone =
        adminMatch?.phone ||
        (() => {
          let hash = 0;
          for (const ch of sup.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
          const digits = String(hash % 100000000).padStart(8, "0");
          return `+9198${digits}`;
        })();
      const sellerUser = await prisma.user.create({
        data: {
          id: `usr_${sup.id}`,
          phoneNumber: sellerPhone,
          phoneVerified: true,
          email: `${sup.id}@merchantofindia.in`,
          emailVerified: true,
          fullName: adminMatch?.applicantName || `${sup.name} Director`,
          role: "SELLER",
        },
      });

      // 2. Map business type
      let bType: "MANUFACTURER" | "WHOLESALER" | "DISTRIBUTOR" | "RETAILER" | "SERVICE_PROVIDER" = "MANUFACTURER";
      if (sup.type.toLowerCase().includes("service")) bType = "SERVICE_PROVIDER";
      else if (sup.type.toLowerCase().includes("whole")) bType = "WHOLESALER";
      else if (sup.type.toLowerCase().includes("distrib")) bType = "DISTRIBUTOR";

      // 3. Create BusinessProfile
      const bizProfile = await prisma.businessProfile.create({
        data: {
          id: sup.id,
          userId: sellerUser.id,
          businessName: sup.name,
          slug: sup.id,
          businessType: bType,
          description: sup.description,
          gstin,
          pan,
          verificationStatus: isVerified ? "VERIFIED" : "PENDING",
          state,
          city,
          pincode: "400001",
          address: `${city} Industrial Development Area, Phase II`,
          yearEstablished: sup.year,
          ratingAvg: parseFloat(sup.rating) || 4.5,
          reviewsCount: sup.reviews || 10,
        },
      });
      supplierProfileMap.set(sup.id, bizProfile.id);

      // 4. Create VerificationDoc record
      await prisma.verificationDoc.create({
        data: {
          businessId: bizProfile.id,
          docType: "GST_CERTIFICATE",
          fileUrl: `/docs/gst_${sup.id}.pdf`,
          status: isVerified ? "VERIFIED" : "PENDING",
          notes: isVerified ? "Verified via GST Portal API with active 3B filing status" : "Pending admin review",
          reviewedBy: isVerified ? adminUser.id : null,
          reviewedAt: isVerified ? new Date("2026-10-15T10:00:00Z") : null,
        },
      });

      // 5. Create Subscription
      await prisma.subscription.create({
        data: {
          businessId: bizProfile.id,
          tier: isVerified ? "GROWTH" : "FREE",
          startDate: new Date("2026-01-01T00:00:00Z"),
          isActive: true,
          paymentRef: isVerified ? "razorpay_sub_mock_123" : null,
        },
      });
    }

    // ----------------------------------------------------
    // 5. SEED LISTINGS (PRODUCTS & SERVICES)
    // ----------------------------------------------------
    console.log("📦  Seeding Unified Product & Service Catalog...");

    // Seed Preview Catalog items
    for (const p of PREVIEW_PRODUCTS) {
      const catSlug = p.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const categoryId = categoryMap.get(catSlug) || categoryMap.get(p.category.toLowerCase()) || categoryMap.get("cat-machinery") || "";
      const businessId = supplierProfileMap.get(p.sid) || uniqueSuppliers[0].id;
      const isService = p.kind === "Service";

      const priceClean = p.price.replace(/[^0-9–-]/g, "");
      const priceParts = priceClean.split(/[–-]/).map((n) => parseFloat(n.trim())).filter((n) => !isNaN(n));
      const priceMin = priceParts[0] || 100;
      const priceMax = priceParts[1] || priceMin * 1.5;

      await prisma.listing.create({
        data: {
          id: p.id,
          businessId,
          title: p.title,
          slug: p.id,
          type: isService ? "SERVICE" : "PRODUCT",
          categoryId,
          status: "PUBLISHED",
          description: p.detail,
          images: stringifyIfSqlite([`/images/${p.image}.jpg`], isSqlite),
          priceMin: !isService ? priceMin : null,
          priceMax: !isService ? priceMax : null,
          priceUnit: p.unit,
          minOrderQuantity: !isService ? parseInt(p.moq.replace(/[^0-9]/g, ""), 10) || 10 : null,
          supplyCapacity: !isService ? "10,000 units / month" : null,
          specifications: stringifyIfSqlite({ Quality: "Industrial Standard", Packaging: "Standard Box" }, isSqlite),
          rateMin: isService ? priceMin : null,
          rateMax: isService ? priceMax : null,
          rateType: isService ? "FIXED" : null,
          serviceAreas: stringifyIfSqlite(["Mumbai", "Pune", "Delhi", "Bengaluru"], isSqlite),
          qualifications: stringifyIfSqlite(["ISO Certified", "Government Approved Vendor"], isSqlite),
          viewsCount: p.reviews * 15 + 80,
          enquiriesCount: Math.floor(p.reviews / 3),
          isFeatured: p.verified,
        },
      });
    }

    // Seed Rich Engineering Listings from SEED_LISTINGS
    for (const sl of SEED_LISTINGS) {
      const categoryId = categoryMap.get(sl.categorySlug) || categoryMap.get("cat-machinery") || "";
      const businessId = sl.businessId;

      const existingListing = await prisma.listing.findUnique({ where: { slug: sl.slug } });
      if (!existingListing) {
        await prisma.listing.create({
          data: {
            id: sl.id,
            businessId,
            title: sl.title,
            slug: sl.slug,
            type: sl.type,
            categoryId,
            status: "PUBLISHED",
            description: sl.description,
            images: stringifyIfSqlite(sl.images, isSqlite),
            priceMin: sl.priceMin || null,
            priceMax: sl.priceMax || null,
            priceUnit: sl.priceUnit || null,
            minOrderQuantity: sl.minOrderQuantity || null,
            supplyCapacity: sl.supplyCapacity || null,
            specifications: stringifyIfSqlite(sl.specifications || {}, isSqlite),
            rateMin: sl.rateMin || null,
            rateMax: sl.rateMax || null,
            rateType: sl.rateType || null,
            serviceAreas: stringifyIfSqlite(sl.serviceAreas || [], isSqlite),
            qualifications: stringifyIfSqlite(sl.qualifications || [], isSqlite),
            viewsCount: sl.viewsCount,
            enquiriesCount: 12,
            isFeatured: sl.isFeatured,
          },
        });
      }
    }

    // ----------------------------------------------------
    // 6. SEED BUY REQUIREMENTS (RFQS) & QUOTATIONS
    // ----------------------------------------------------
    console.log("📑  Seeding RFQ Buy Requirements and Seller Quotations...");

    /**
     * DB contract note: the Prisma RFQStatus enum is the API contract set
     * (OPEN | QUOTED | CLOSED | CANCELLED). The in-memory demo store adds a
     * two-sided lifecycle tier "ACCEPTED" that documents award state in the
     * preview dashboards; at the persistence layer that tier collapses into
     * QUOTED and the authoritative award lives on quotations.status (ACCEPTED).
     * [Phase-1.5 — A5, ADR-006] The write cutover ADOPTED this mapping instead
     * of extending RFQStatus: `src/modules/rfq/rfq-postgres.ts` derives the
     * payload "ACCEPTED" tier on read (QUOTED + an accepted quotation) and the
     * RFQ-not-active bid gate treats QUOTED-with-award as closed, so both
     * adapters serve the same RFQ/quote vocabulary without a migration.
     */
    const RFQ_DB_STATUS: Record<string, "OPEN" | "QUOTED" | "CLOSED" | "CANCELLED"> = {
      OPEN: "OPEN",
      QUOTED: "QUOTED",
      ACCEPTED: "QUOTED",
      CLOSED: "CLOSED",
      CANCELLED: "CANCELLED",
    };

    const QUOTE_DB_STATUS: Record<string, "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED"> = {
      PENDING: "PENDING",
      ACCEPTED: "ACCEPTED",
      REJECTED: "REJECTED",
      EXPIRED: "EXPIRED",
    };

    for (const rfq of IN_MEMORY_RFQS) {
      const categoryId = categoryMap.get(rfq.categorySlug) || categoryMap.get("cat-machinery") || "";
      // Only quotations for THIS requirement are created below — count them so
      // buy_requirements.quotes_count is relational-truthful in the database.
      const matchingQuotes = IN_MEMORY_QUOTATIONS.filter((q) => q.requirementId === rfq.id);

      const createdRfq = await prisma.buyRequirement.create({
        data: {
          id: rfq.id,
          buyerId: buyerUser.id,
          categoryId,
          title: rfq.title,
          description: rfq.description,
          quantity: rfq.quantity,
          unit: rfq.unit,
          targetBudget: rfq.targetBudget,
          expectedDeliveryDate: new Date("2026-11-20T00:00:00Z"),
          deliveryPincode: rfq.deliveryPincode,
          // Phase-1.5 (A5): the payload contract renders deliveryCity/State, so
          // reseeded PostgreSQL rows hydrate them exactly like the demo store.
          deliveryCity: rfq.deliveryCity,
          deliveryState: rfq.deliveryState,
          status: RFQ_DB_STATUS[rfq.status] ?? "OPEN",
          quotesCount: matchingQuotes.length,
        },
      });

      // Find matching quotation
      for (const quote of matchingQuotes) {
        await prisma.quotation.create({
          data: {
            id: quote.id,
            requirementId: createdRfq.id,
            sellerBusinessId: quote.sellerBusinessId,
            quoteAmount: quote.quoteAmount,
            gstAmount: quote.gstAmount,
            totalAmount: quote.totalAmount,
            validUntil: new Date(quote.validUntil),
            terms: quote.terms,
            status: QUOTE_DB_STATUS[quote.status] ?? "PENDING",
          },
        });
      }
    }

    // ----------------------------------------------------
    // 6.5 SEED DEMO CONVERSATIONS & MESSAGES (messaging cutover)
    // ----------------------------------------------------
    console.log("💬  Seeding Buyer-Supplier Conversation Threads and Messages...");

    /**
     * [Phase-1.5 — A6, ADR-007] The in-memory demo threads (th-1..th-4) are the
     * canonical seed source; every thread is persisted under the conversation
     * convention `(buyerUserId, sellerBusinessId, subject)`:
     *   - buyer side  = the designated seed buyer (`usr_buyer_delhi`);
     *   - seller side = the business profile resolved BY PARTNER NAME (all four
     *     demo partners are real seeded profiles);
     *   - subject     = the thread's "item" context (e.g. "SS-304 Hex Head
     *     Bolts") so payload threads render identically in both adapters.
     * Supplier-side messages map to the business OWNER's user id (a real FK on
     * messages.senderId); the buyer's own posts map to the buyer user id.
     * Seeded history is marked read so the unread badge stays honest for
     * post-cutover traffic. Runtime-created threads use uuid ids instead.
     */
    for (const thread of IN_MEMORY_CONVERSATIONS) {
      const partnerProfile = await prisma.businessProfile.findFirst({
        where: { businessName: thread.partner },
        include: { user: { select: { id: true } } },
      });
      if (!partnerProfile) {
        console.warn(`    ⚠️  Skipping thread "${thread.id}": no business profile named "${thread.partner}"`);
        continue;
      }

      const threadMessages = IN_MEMORY_MESSAGES.filter((m) => m.conversationId === thread.id);
      if (threadMessages.length === 0) continue;

      const firstMessageAt = new Date(threadMessages[0].createdAt);
      const lastMessage = threadMessages[threadMessages.length - 1];
      const lastMessageAt = new Date(lastMessage.createdAt);

      await prisma.conversation.create({
        data: {
          id: thread.id,
          buyerUserId: buyerUser.id,
          sellerBusinessId: partnerProfile.id,
          subject: thread.item,
          lastMessagePreview: lastMessage.content,
          lastMessageAt,
          createdAt: firstMessageAt,
        },
      });

      for (const msg of threadMessages) {
        // ADR-007 sender mapping: the partner business's owner user posts the
        // demo supplier lines; "guest-user"/buyer-posted lines bind to the
        // buyer user so messages.senderId always satisfies its user FK.
        const senderIsBusiness =
          msg.senderName === thread.partner || msg.senderId.startsWith("supplier-");
        await prisma.message.create({
          data: {
            id: msg.id,
            conversationId: thread.id,
            senderId: senderIsBusiness ? partnerProfile.user?.id ?? buyerUser.id : buyerUser.id,
            senderName: msg.senderName,
            content: msg.content,
            isRead: true,
            createdAt: new Date(msg.createdAt),
          },
        });
      }
    }

    // ----------------------------------------------------
    // 7. SEED AUDIT LOGS FOR ADMIN VERIFICATIONS
    // ----------------------------------------------------
    console.log("📝  Seeding Compliance Audit Logs...");
    for (const v of ADMIN_VERIFICATIONS) {
      await prisma.auditLog.create({
        data: {
          userId: adminUser.id,
          action: v.status === "VERIFIED" ? "SELLER_VERIFY_APPROVED" : "SELLER_APPLICATION_SUBMITTED",
          entityType: "BusinessProfile",
          entityId: v.id,
          metadata: stringifyIfSqlite(
            {
              businessName: v.businessName,
              gstin: v.gstin,
              pan: v.pan,
              city: v.city,
              state: v.state,
              status: v.status,
            },
            isSqlite
          ),
          ipAddress: "127.0.0.1",
        },
      });
    }

    // ----------------------------------------------------
    // 8. VERIFICATION SUMMARY
    // ----------------------------------------------------
    const counts = {
      users: await prisma.user.count(),
      businesses: await prisma.businessProfile.count(),
      categories: await prisma.category.count(),
      listings: await prisma.listing.count(),
      rfqs: await prisma.buyRequirement.count(),
      quotations: await prisma.quotation.count(),
      auditLogs: await prisma.auditLog.count(),
      conversations: await prisma.conversation.count(),
      messages: await prisma.message.count(),
      indianStates: INDIAN_STATES_AND_UTS.length,
    };

    console.log("✅  ================================================");
    console.log("🎉  MERCHANT OF INDIA SEEDING COMPLETED SUCCESSFULLY!");
    console.log(`    - Users Created:           ${counts.users}`);
    console.log(`    - Business Profiles:       ${counts.businesses}`);
    console.log(`    - Categories (w/ Subs):    ${counts.categories}`);
    console.log(`    - Listings (Prod/Service): ${counts.listings}`);
    console.log(`    - RFQ Requirements:        ${counts.rfqs}`);
    console.log(`    - Quotations (with GST):   ${counts.quotations}`);
    console.log(`    - Audit Logs:              ${counts.auditLogs}`);
    console.log(`    - Conversations/Threads:   ${counts.conversations}`);
    console.log(`    - Messages (seeded):       ${counts.messages}`);
    console.log(`    - Indian States/UTs:       ${counts.indianStates}`);
    console.log("=====================================================");

    await prisma.$disconnect();
  } catch (error) {
    console.error("❌  Seeding failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

seed();
