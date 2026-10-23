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

      <div className="supplier-body">
        <p className="supplier-description">
          {supplier.description}
        </p>

        <div className="supplier-signals">
          {supplier.verified ? (
            <span className="badge verified">Verified business</span>
          ) : (
            <span className="badge neutral">Business listing</span>
          )}
          <span className="rating">
            <SvgIcon name="star" size="sm" /> {supplier.rating} ({supplier.reviews})
          </span>
        </div>
      </div>

      <div className="supplier-bottom">
        <span className="small muted">{supplier.response} response rate</span>
        <Link href={`/suppliers/${supplier.id}`}>
          <button className="btn outline sm">
            View business <SvgIcon name="right" size="sm" />
          </button>
        </Link>
      </div>
    </article>
  );
}
