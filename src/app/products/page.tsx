"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { ProductCard } from "@/components/preview/ProductCard";
import { PREVIEW_PRODUCTS, PREVIEW_CATEGORIES } from "@/data/previewCatalog";

export default function ProductsPage() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = PREVIEW_PRODUCTS.filter((p) => {
    const matchCategory = selectedCategory === "All" || p.category === selectedCategory;
    const matchQuery =
      !query ||
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.supplier.toLowerCase().includes(query.toLowerCase()) ||
      p.city.toLowerCase().includes(query.toLowerCase());
    return matchCategory && matchQuery;
  });

  return (
    <main>
      <div className="page-top">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <span>Products</span>
          </div>
          <h1>Explore Marketplace Products</h1>
          <p>Discover verified Indian manufacturers and wholesale distributors.</p>
        </div>
      </div>

      <div className="container catalog-layout">
        {/* Filter Panel */}
        <aside className="filter-panel">
          <h3>
            <span>Filters</span>
            {(selectedCategory !== "All" || query) && (
              <button
                className="text-link"
                style={{ fontSize: 12 }}
                onClick={() => {
                  setSelectedCategory("All");
                  setQuery("");
                }}
              >
                Reset
              </button>
            )}
          </h3>

          <div className="filter-group">
            <h4>Category</h4>
            <div className="filter-list">
              <button
                className={selectedCategory === "All" ? "active" : ""}
                onClick={() => setSelectedCategory("All")}
              >
                All Categories ({PREVIEW_PRODUCTS.length})
              </button>
              {PREVIEW_CATEGORIES.filter((c) => c.name !== "More Categories").map((c) => {
                const count = PREVIEW_PRODUCTS.filter((p) => p.category === c.name).length;
                return (
                  <button
                    key={c.name}
                    className={selectedCategory === c.name ? "active" : ""}
                    onClick={() => setSelectedCategory(c.name)}
                  >
                    {c.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Product Grid Area */}
        <div>
          <div className="catalog-toolbar">
            <p>
              Showing <strong>{filtered.length}</strong> products
            </p>
            <div className="right">
              <input
                placeholder="Search products..."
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
                <SvgIcon name="search" />
              </div>
              <h3>No products found</h3>
              <p>Try clearing your category filter or searching for another keyword.</p>
            </div>
          ) : (
            <div className="catalog-grid">
              {filtered.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
