"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { ProductCard } from "@/components/preview/ProductCard";
import { PREVIEW_PRODUCTS } from "@/data/previewCatalog";

export default function ServicesPage() {
  const [query, setQuery] = useState("");
  const services = PREVIEW_PRODUCTS.filter((p) => p.kind === "Service");

  const filtered = services.filter((s) => {
    return (
      !query ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.supplier.toLowerCase().includes(query.toLowerCase()) ||
      s.city.toLowerCase().includes(query.toLowerCase())
    );
  });

  return (
    <main>
      <div className="page-top">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <span>Services</span>
          </div>
          <h1>Commercial &amp; Professional Services</h1>
          <p>Connect with certified specialists, maintenance contractors, and corporate advisors.</p>
        </div>
      </div>

      <div className="container" style={{ padding: "40px 0 80px" }}>
        <div className="catalog-toolbar">
          <p>
            Showing <strong>{filtered.length}</strong> services
          </p>
          <div className="right">
            <input
              placeholder="Search services..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                border: "1px solid var(--line)",
                padding: "8px 12px",
                borderRadius: 8,
                fontSize: 13,
                outline: "none",
              }}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty">
            <div className="icon-circle">
              <SvgIcon name="briefcase" />
            </div>
            <h3>No services found</h3>
            <p>Try searching with another keyword or explore all categories.</p>
          </div>
        ) : (
          <div className="catalog-grid">
            {filtered.map((serv) => (
              <ProductCard key={serv.id} product={serv} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
