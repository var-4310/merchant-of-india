import React from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { PreviewSupplier } from "@/data/previewCatalog";

interface SupplierCardProps {
  supplier: PreviewSupplier;
}

export function SupplierCard({ supplier }: SupplierCardProps) {
  return (
    <article className="supplier-card">
      <div className="supplier-top">
        <div className="company-avatar">{supplier.initials}</div>
        <div className="supplier-name">
          <Link href={`/suppliers/${supplier.id}`} style={{ textDecoration: "none" }}>
            <h3>{supplier.name}</h3>
          </Link>
          <div className="supplier-spec">
            {supplier.type} · {supplier.area}
          </div>
        </div>
      </div>

      <div className="supplier-body" style={{ marginTop: 14 }}>
        <p className="supplier-description" style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6, minHeight: 62 }}>
          {supplier.description}
        </p>

        <div className="supplier-signals" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
          {supplier.verified && (
            <span className="badge verified">
              <SvgIcon name="verified" size="sm" /> Verified
            </span>
          )}
          <span className="badge neutral">
            Est. {supplier.year}
          </span>
          <span className="badge info">
            {supplier.response} response rate
          </span>
        </div>
      </div>

      <div className="supplier-bottom">
        <span className="rating">
          <SvgIcon name="star" size="sm" /> {supplier.rating} ({supplier.reviews} reviews)
        </span>
        <Link href={`/suppliers/${supplier.id}`}>
          <button className="btn outline sm">View Profile</button>
        </Link>
      </div>
    </article>
  );
}
