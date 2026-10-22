import React from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { SupplierCard } from "@/components/preview/SupplierCard";
import { PREVIEW_SUPPLIERS } from "@/data/previewCatalog";

export default function SuppliersPage() {
  return (
    <main>
      <div className="page-top">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <span>Suppliers</span>
          </div>
          <h1>Find Trusted Suppliers</h1>
          <p>Discover manufacturers, wholesalers and service providers from across India.</p>
        </div>
      </div>

      <div className="container section">
        <div className="section-head">
          <div>
            <h2>Businesses to explore</h2>
            <p>Verified supplier profiles across major industrial and business hubs.</p>
          </div>
          <Link href="/post">
            <button className="btn primary">
              <SvgIcon name="plus" size="sm" /> Post a Requirement
            </button>
          </Link>
        </div>

        <div className="supplier-grid">
          {PREVIEW_SUPPLIERS.map((s) => (
            <SupplierCard key={s.id} supplier={s} />
          ))}
        </div>
      </div>
    </main>
  );
}
