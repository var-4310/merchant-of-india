import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { ProductCard } from "@/components/preview/ProductCard";
import { PREVIEW_SUPPLIERS, PREVIEW_PRODUCTS } from "@/data/previewCatalog";

export async function generateStaticParams() {
  return PREVIEW_SUPPLIERS.map((s) => ({
    id: s.id,
  }));
}

export const instant = false;

export default async function SupplierProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supplier = PREVIEW_SUPPLIERS.find((s) => s.id === id);
  if (!supplier) {
    notFound();
  }

  const supplierListings = PREVIEW_PRODUCTS.filter((p) => p.sid === supplier.id);

  return (
    <main>
      <div className="container">
        <div className="breadcrumbs" style={{ marginTop: 25 }}>
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/suppliers">Suppliers</Link>
          <span>/</span>
          <span>{supplier.name}</span>
        </div>

        {/* Profile Hero Header */}
        <section className="profile-hero">
          <div className="profile-cover"></div>
          <div className="profile-inner">
            <div className="profile-info-row">
              <div style={{ display: "flex", gap: 18, alignItems: "end" }}>
                <div className="profile-logo">{supplier.initials}</div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h1 style={{ margin: 0 }}>{supplier.name}</h1>
                    {supplier.verified && (
                      <span className="badge verified">
                        <SvgIcon name="verified" size="sm" /> Verified MSME
                      </span>
                    )}
                  </div>
                  <p style={{ margin: "6px 0 0" }}>
                    {supplier.type} · {supplier.area} · Established in {supplier.year}
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <Link href={`/messages?with=${encodeURIComponent(supplier.name)}`}>
                  <button className="btn primary">
                    <SvgIcon name="message" size="sm" /> Contact Supplier
                  </button>
                </Link>
                <Link href={`/post?supplier=${encodeURIComponent(supplier.name)}`}>
                  <button className="btn outline">Request Quote</button>
                </Link>
              </div>
            </div>

            {/* Profile Navigation Tabs */}
            <div className="profile-tabs">
              <button className="tab active">Overview</button>
              <button className="tab">Listings ({supplierListings.length})</button>
              <button className="tab">Reviews ({supplier.reviews})</button>
              <button className="tab">Certifications &amp; GST</button>
            </div>

            {/* Overview Content */}
            <div className="profile-tab-content">
              <h3>About the Business</h3>
              <p style={{ lineHeight: 1.8, fontSize: 14 }}>{supplier.description}</p>

              <h3 style={{ marginTop: 32 }}>Catalog Offerings</h3>
              {supplierListings.length === 0 ? (
                <p style={{ color: "var(--muted)" }}>No public listings published yet.</p>
              ) : (
                <div className="product-grid" style={{ marginTop: 16 }}>
                  {supplierListings.map((prod) => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
