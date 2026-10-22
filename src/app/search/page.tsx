"use client";

import React, { useState, useEffect, Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { ProductCard } from "@/components/preview/ProductCard";
import { SupplierCard } from "@/components/preview/SupplierCard";
import {
  PREVIEW_PRODUCTS,
  PREVIEW_SUPPLIERS,
  PREVIEW_CATEGORIES,
  PreviewProduct,
  PreviewSupplier,
} from "@/data/previewCatalog";

// State code / name mapping for Indian states
const STATE_MAP: Record<string, string> = {
  TN: "Tamil Nadu",
  DL: "Delhi",
  RJ: "Rajasthan",
  HR: "Haryana",
  TS: "Telangana",
  GJ: "Gujarat",
  MH: "Maharashtra",
  KA: "Karnataka",
  PB: "Punjab",
  UP: "Uttar Pradesh",
  WB: "West Bengal",
  AP: "Andhra Pradesh",
};

function extractState(locationStr: string): string {
  const parts = locationStr.split(",").map((s) => s.trim());
  if (parts.length > 1) {
    const candidate = parts[parts.length - 1];
    return STATE_MAP[candidate.toUpperCase()] || candidate;
  }
  return locationStr;
}

const INDIAN_STATES = [
  "All India",
  "Tamil Nadu",
  "Delhi",
  "Telangana",
  "Gujarat",
  "Maharashtra",
  "Karnataka",
  "Haryana",
  "Rajasthan",
  "Punjab",
  "Uttar Pradesh",
  "West Bengal",
  "Andhra Pradesh",
];

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlQuery = searchParams.get("q") || "";
  const urlState = searchParams.get("state") || searchParams.get("loc") || "All India";
  const urlCategory = searchParams.get("category") || "All";
  const urlType = searchParams.get("type") || "ALL";

  const [searchInput, setSearchInput] = useState(urlQuery);
  const [activeQuery, setActiveQuery] = useState(urlQuery);
  const [selectedState, setSelectedState] = useState(urlState);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [activeTab, setActiveTab] = useState<"ALL" | "PRODUCTS" | "SERVICES" | "SUPPLIERS">(
    urlType === "PRODUCT"
      ? "PRODUCTS"
      : urlType === "SERVICE"
      ? "SERVICES"
      : urlType === "SUPPLIER"
      ? "SUPPLIERS"
      : "ALL"
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  // Sync state when URL params change without triggering setState in effects
  const [prevParams, setPrevParams] = useState({ urlQuery, urlState, urlCategory, urlType });
  if (
    prevParams.urlQuery !== urlQuery ||
    prevParams.urlState !== urlState ||
    prevParams.urlCategory !== urlCategory ||
    prevParams.urlType !== urlType
  ) {
    setPrevParams({ urlQuery, urlState, urlCategory, urlType });
    setSearchInput(urlQuery);
    setActiveQuery(urlQuery);
    setSelectedState(urlState);
    setSelectedCategory(urlCategory);
    setActiveTab(
      urlType === "PRODUCT"
        ? "PRODUCTS"
        : urlType === "SERVICE"
        ? "SERVICES"
        : urlType === "SUPPLIER"
        ? "SUPPLIERS"
        : "ALL"
    );
  }

  // Check auth session for server-side contact shielding
  useEffect(() => {
    let ignore = false;
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (!ignore) {
          setIsAuthenticated(res.ok);
        }
      } catch {
        if (!ignore) {
          setIsAuthenticated(false);
        }
      }
    }
    checkAuth();
    return () => {
      ignore = true;
    };
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set("q", searchInput.trim());
    if (selectedState !== "All India") params.set("state", selectedState);
    if (selectedCategory !== "All") params.set("category", selectedCategory);
    if (activeTab !== "ALL") params.set("type", activeTab);
    router.push(`/search?${params.toString()}`);
  }

  function handleCategorySelect(catName: string) {
    setSelectedCategory(catName);
    const params = new URLSearchParams();
    if (activeQuery) params.set("q", activeQuery);
    if (selectedState !== "All India") params.set("state", selectedState);
    if (catName !== "All") params.set("category", catName);
    if (activeTab !== "ALL") params.set("type", activeTab);
    router.push(`/search?${params.toString()}`);
  }

  function handleStateSelect(stateName: string) {
    setSelectedState(stateName);
    const params = new URLSearchParams();
    if (activeQuery) params.set("q", activeQuery);
    if (stateName !== "All India") params.set("state", stateName);
    if (selectedCategory !== "All") params.set("category", selectedCategory);
    if (activeTab !== "ALL") params.set("type", activeTab);
    router.push(`/search?${params.toString()}`);
  }

  function handleTabChange(tab: "ALL" | "PRODUCTS" | "SERVICES" | "SUPPLIERS") {
    setActiveTab(tab);
    const params = new URLSearchParams();
    if (activeQuery) params.set("q", activeQuery);
    if (selectedState !== "All India") params.set("state", selectedState);
    if (selectedCategory !== "All") params.set("category", selectedCategory);
    if (tab !== "ALL") params.set("type", tab);
    router.push(`/search?${params.toString()}`);
  }

  // Filter Products & Services
  const filteredProducts = useMemo(() => {
    return PREVIEW_PRODUCTS.filter((item: PreviewProduct) => {
      // Tab filter
      if (activeTab === "PRODUCTS" && item.kind !== "Product") return false;
      if (activeTab === "SERVICES" && item.kind !== "Service") return false;

      // Category filter
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }

      // State filter
      if (selectedState !== "All India") {
        const itemState = extractState(item.city);
        const matchState =
          itemState.toLowerCase() === selectedState.toLowerCase() ||
          item.city.toLowerCase().includes(selectedState.toLowerCase());
        if (!matchState) return false;
      }

      // Query filter (title, description/detail, category, state, supplier)
      if (activeQuery) {
        const q = activeQuery.toLowerCase();
        const itemState = extractState(item.city).toLowerCase();
        const inTitle = item.title.toLowerCase().includes(q);
        const inDetail = (item.detail || "").toLowerCase().includes(q);
        const inCategory = item.category.toLowerCase().includes(q);
        const inCity = item.city.toLowerCase().includes(q);
        const inState = itemState.includes(q);
        const inSupplier = item.supplier.toLowerCase().includes(q);
        if (!inTitle && !inDetail && !inCategory && !inCity && !inState && !inSupplier) {
          return false;
        }
      }

      return true;
    });
  }, [activeTab, selectedCategory, selectedState, activeQuery]);

  // Filter Suppliers
  const filteredSuppliers = useMemo(() => {
    if (activeTab === "PRODUCTS" || activeTab === "SERVICES") return [];

    return PREVIEW_SUPPLIERS.filter((s: PreviewSupplier) => {
      // State filter
      if (selectedState !== "All India") {
        const sState = extractState(s.area);
        const matchState =
          sState.toLowerCase() === selectedState.toLowerCase() ||
          s.area.toLowerCase().includes(selectedState.toLowerCase());
        if (!matchState) return false;
      }

      // Category filter: check if this supplier offers products in selectedCategory
      if (selectedCategory !== "All") {
        const hasCategory = PREVIEW_PRODUCTS.some(
          (p) => p.sid === s.id && p.category === selectedCategory
        );
        if (!hasCategory) return false;
      }

      // Query filter (name, description, area, state, type)
      if (activeQuery) {
        const q = activeQuery.toLowerCase();
        const sState = extractState(s.area).toLowerCase();
        const inName = s.name.toLowerCase().includes(q);
        const inDesc = (s.description || "").toLowerCase().includes(q);
        const inArea = s.area.toLowerCase().includes(q);
        const inState = sState.includes(q);
        const inType = s.type.toLowerCase().includes(q);
        const inProducts = PREVIEW_PRODUCTS.some(
          (p) =>
            p.sid === s.id &&
            (p.title.toLowerCase().includes(q) ||
              p.detail.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q))
        );
        if (!inName && !inDesc && !inArea && !inState && !inType && !inProducts) {
          return false;
        }
      }

      return true;
    });
  }, [activeTab, selectedState, selectedCategory, activeQuery]);

  const totalResults =
    activeTab === "SUPPLIERS"
      ? filteredSuppliers.length
      : activeTab === "PRODUCTS" || activeTab === "SERVICES"
      ? filteredProducts.length
      : filteredProducts.length + filteredSuppliers.length;

  return (
    <main>
      {/* Top Banner & Search Header */}
      <div className="page-top" style={{ background: "linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%)", padding: "36px 0 32px" }}>
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <span>Marketplace Search</span>
          </div>
          <h1 style={{ fontSize: "clamp(24px, 3.2vw, 32px)", fontWeight: 800, color: "var(--navy)" }}>
            Search Marketplace Catalog
          </h1>
          <p style={{ marginTop: 6, color: "var(--muted)", fontSize: 14 }}>
            Explore verified manufacturers, products, industrial services, and distributors across India.
          </p>

          {/* Unified Search Input Bar */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              marginTop: 22,
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              maxWidth: 820,
              background: "#fff",
              padding: "7px 10px",
              borderRadius: 14,
              border: "1px solid var(--line)",
              boxShadow: "0 6px 20px #0f172a08",
            }}
          >
            <div style={{ flex: 1, minWidth: 200, display: "flex", alignItems: "center", gap: 10, paddingLeft: 6 }}>
              <span style={{ color: "var(--muted)" }}>
                <SvgIcon name="search" size="sm" />
              </span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products, services, keywords, or suppliers..."
                style={{
                  border: 0,
                  outline: "none",
                  width: "100%",
                  fontSize: 14,
                  color: "var(--ink)",
                  background: "transparent",
                }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", borderLeft: "1px solid var(--line)", paddingLeft: 10 }}>
              <span style={{ color: "var(--muted)", marginRight: 6 }}>
                <SvgIcon name="map-pin" size="sm" />
              </span>
              <select
                value={selectedState}
                onChange={(e) => handleStateSelect(e.target.value)}
                style={{
                  border: 0,
                  outline: "none",
                  fontSize: 13,
                  color: "var(--ink)",
                  background: "transparent",
                  cursor: "pointer",
                  paddingRight: 6,
                }}
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn primary" style={{ minWidth: 105, padding: "9px 18px", borderRadius: 10 }}>
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="container catalog-layout">
        {/* Sidebar Filters */}
        <aside className="filter-panel" style={{ alignSelf: "start" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Filters</h3>
            {(activeQuery || selectedCategory !== "All" || selectedState !== "All India" || activeTab !== "ALL") && (
              <button
                type="button"
                className="text-link"
                style={{ fontSize: 12, border: 0, background: "transparent", cursor: "pointer", color: "var(--accent-ink)" }}
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                  setSelectedCategory("All");
                  setSelectedState("All India");
                  setActiveTab("ALL");
                  router.push("/search");
                }}
              >
                Reset all
              </button>
            )}
          </div>

          {/* Location State Filter */}
          <div className="filter-group">
            <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>State / Territory</h4>
            <div className="filter-list">
              {INDIAN_STATES.slice(0, 8).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={selectedState === st ? "active" : ""}
                  onClick={() => handleStateSelect(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter */}
          <div className="filter-group">
            <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Marketplace Category</h4>
            <div className="filter-list">
              <button
                type="button"
                className={selectedCategory === "All" ? "active" : ""}
                onClick={() => handleCategorySelect("All")}
              >
                All Categories ({PREVIEW_PRODUCTS.length})
              </button>
              {PREVIEW_CATEGORIES.filter((c) => c.name !== "More Categories").map((c) => {
                const count = PREVIEW_PRODUCTS.filter((p) => p.category === c.name).length;
                return (
                  <button
                    key={c.name}
                    type="button"
                    className={selectedCategory === c.name ? "active" : ""}
                    onClick={() => handleCategorySelect(c.name)}
                  >
                    {c.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Server-Side Contact Shielding Callout in Sidebar */}
          <div
            style={{
              marginTop: 20,
              padding: 14,
              borderRadius: 12,
              background: "#faf5ee",
              border: "1px solid #ebd9c3",
              fontSize: 12,
              lineHeight: 1.5,
              color: "#7a4515",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 4 }}>
              <SvgIcon name="shield" size="sm" />
              <span>Contact Privacy Shield</span>
            </div>
            {isAuthenticated ? (
              <p style={{ margin: 0, color: "#256b3b" }}>
                ✓ Authenticated session active. Direct seller contact numbers are unlocked.
              </p>
            ) : (
              <p style={{ margin: 0 }}>
                Supplier direct phone numbers and emails are masked. Sign in with mobile OTP to unlock direct contact.
              </p>
            )}
          </div>
        </aside>

        {/* Search Results Area */}
        <div>
          {/* Tabs & Meta Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              paddingBottom: 16,
              borderBottom: "1px solid var(--line)",
              marginBottom: 24,
            }}
          >
            {/* Type Switcher Tabs */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => handleTabChange("ALL")}
                style={{
                  padding: "7px 15px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: "pointer",
                  border: "1px solid",
                  background: activeTab === "ALL" ? "var(--navy)" : "#fff",
                  color: activeTab === "ALL" ? "#fff" : "var(--muted)",
                  borderColor: activeTab === "ALL" ? "var(--navy)" : "var(--line)",
                  transition: "all 0.15s",
                }}
              >
                All Results ({totalResults})
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("PRODUCTS")}
                style={{
                  padding: "7px 15px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: "pointer",
                  border: "1px solid",
                  background: activeTab === "PRODUCTS" ? "var(--accent-ink)" : "#fff",
                  color: activeTab === "PRODUCTS" ? "#fff" : "var(--muted)",
                  borderColor: activeTab === "PRODUCTS" ? "var(--accent-ink)" : "var(--line)",
                  transition: "all 0.15s",
                }}
              >
                Products ({PREVIEW_PRODUCTS.filter((p) => p.kind === "Product").length})
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("SERVICES")}
                style={{
                  padding: "7px 15px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: "pointer",
                  border: "1px solid",
                  background: activeTab === "SERVICES" ? "#2b6cb0" : "#fff",
                  color: activeTab === "SERVICES" ? "#fff" : "var(--muted)",
                  borderColor: activeTab === "SERVICES" ? "#2b6cb0" : "var(--line)",
                  transition: "all 0.15s",
                }}
              >
                Services ({PREVIEW_PRODUCTS.filter((p) => p.kind === "Service").length})
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("SUPPLIERS")}
                style={{
                  padding: "7px 15px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: "pointer",
                  border: "1px solid",
                  background: activeTab === "SUPPLIERS" ? "#2f855a" : "#fff",
                  color: activeTab === "SUPPLIERS" ? "#fff" : "var(--muted)",
                  borderColor: activeTab === "SUPPLIERS" ? "#2f855a" : "var(--line)",
                  transition: "all 0.15s",
                }}
              >
                Suppliers ({PREVIEW_SUPPLIERS.length})
              </button>
            </div>

            {/* Results count & active search tags */}
            <div style={{ fontSize: 13, color: "var(--muted)" }}>
              Found <strong>{totalResults}</strong> matching results
              {activeQuery && (
                <span> for &ldquo;<strong>{activeQuery}</strong>&rdquo;</span>
              )}
              {selectedState !== "All India" && (
                <span> in <strong>{selectedState}</strong></span>
              )}
            </div>
          </div>

          {/* Active Filter Pills */}
          {(activeQuery || selectedCategory !== "All" || selectedState !== "All India") && (
            <div className="active-filters">
              {activeQuery && (
                <span className="badge neutral" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  Keyword: {activeQuery}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setActiveQuery("");
                      const params = new URLSearchParams(searchParams.toString());
                      params.delete("q");
                      router.push(`/search?${params.toString()}`);
                    }}
                    style={{ border: 0, background: "none", cursor: "pointer", color: "inherit", padding: 0 }}
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedCategory !== "All" && (
                <span className="badge neutral" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  Category: {selectedCategory}
                  <button
                    type="button"
                    onClick={() => handleCategorySelect("All")}
                    style={{ border: 0, background: "none", cursor: "pointer", color: "inherit", padding: 0 }}
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedState !== "All India" && (
                <span className="badge neutral" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  State: {selectedState}
                  <button
                    type="button"
                    onClick={() => handleStateSelect("All India")}
                    style={{ border: 0, background: "none", cursor: "pointer", color: "inherit", padding: 0 }}
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Contact Shield Warning Banner when Unauthenticated */}
          {isAuthenticated === false && (
            <div
              style={{
                marginBottom: 24,
                padding: "14px 18px",
                borderRadius: 12,
                background: "#f0f4f9",
                border: "1px solid #d4e0ee",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "#254b77" }}>
                  <SvgIcon name="shield" size="sm" />
                </span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)" }}>
                    Seller Contact Shielding Active
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    Phone numbers and emails are masked: <strong>+91 98••• •••••</strong>. Verify your mobile number with OTP to connect directly.
                  </div>
                </div>
              </div>
              <Link href="/auth/login?redirect=/search">
                <button className="btn outline sm" style={{ background: "#fff" }}>
                  Sign in with OTP
                </button>
              </Link>
            </div>
          )}

          {/* Results: Zero State */}
          {totalResults === 0 ? (
            <div className="empty" style={{ padding: "60px 20px" }}>
              <div className="icon-circle">
                <SvgIcon name="search" size="lg" />
              </div>
              <h3 style={{ marginTop: 16 }}>No listings or suppliers match your search</h3>
              <p style={{ marginTop: 6, color: "var(--muted)", fontSize: 13, maxWidth: 420, marginInline: "auto" }}>
                We couldn&apos;t find any records for &ldquo;{activeQuery || selectedCategory}&rdquo; in {selectedState}. Try checking for typos or resetting your filters.
              </p>
              <button
                type="button"
                className="btn primary"
                style={{ marginTop: 18 }}
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                  setSelectedCategory("All");
                  setSelectedState("All India");
                  setActiveTab("ALL");
                  router.push("/search");
                }}
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
              {/* Products & Services Section */}
              {filteredProducts.length > 0 && activeTab !== "SUPPLIERS" && (
                <section>
                  {activeTab === "ALL" && (
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 16 }}>
                      <h3 style={{ fontSize: 18, fontWeight: 750, color: "var(--navy)" }}>
                        Products &amp; Commercial Services ({filteredProducts.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleTabChange("PRODUCTS")}
                        className="text-link"
                        style={{ fontSize: 12, border: 0, background: "transparent", cursor: "pointer", color: "var(--accent-ink)" }}
                      >
                        View all products →
                      </button>
                    </div>
                  )}
                  <div className="catalog-grid">
                    {filteredProducts.map((prod) => (
                      <ProductCard key={prod.id} product={prod} />
                    ))}
                  </div>
                </section>
              )}

              {/* Suppliers Section */}
              {filteredSuppliers.length > 0 && activeTab !== "PRODUCTS" && activeTab !== "SERVICES" && (
                <section style={{ borderTop: activeTab === "ALL" && filteredProducts.length > 0 ? "1px solid var(--line)" : "none", paddingTop: activeTab === "ALL" && filteredProducts.length > 0 ? 32 : 0 }}>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 16 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 750, color: "var(--navy)" }}>
                      Verified Suppliers &amp; Manufacturers ({filteredSuppliers.length})
                    </h3>
                    {activeTab === "ALL" && (
                      <button
                        type="button"
                        onClick={() => handleTabChange("SUPPLIERS")}
                        className="text-link"
                        style={{ fontSize: 12, border: 0, background: "transparent", cursor: "pointer", color: "var(--accent-ink)" }}
                      >
                        View all suppliers →
                      </button>
                    )}
                  </div>
                  <div className="supplier-grid">
                    {filteredSuppliers.map((sup) => (
                      <div key={sup.id} style={{ display: "flex", flexDirection: "column" }}>
                        <SupplierCard supplier={sup} />
                        {/* Server-Side Contact Shielding Status under Supplier Card */}
                        <div
                          style={{
                            marginTop: -8,
                            marginBottom: 16,
                            padding: "8px 14px",
                            border: "1px solid var(--line)",
                            borderTop: 0,
                            borderRadius: "0 0 14px 14px",
                            background: isAuthenticated ? "#f0fdf4" : "#fbfcfe",
                            fontSize: 11,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          {isAuthenticated ? (
                            <span style={{ color: "#166534", display: "flex", alignItems: "center", gap: 5 }}>
                              <SvgIcon name="check" size="sm" /> Contact: +91 98••• ••••• (Verified)
                            </span>
                          ) : (
                            <>
                              <span style={{ color: "var(--muted)", display: "flex", alignItems: "center", gap: 5 }}>
                                <SvgIcon name="shield" size="sm" /> Phone shielded (+91 98••• •••••)
                              </span>
                              <Link href={`/auth/login?redirect=/suppliers/${sup.id}`} style={{ fontSize: 11, color: "var(--accent-ink)", fontWeight: 700, textDecoration: "none" }}>
                                Unlock OTP →
                              </Link>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "80px 0", textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
          Loading Pan-India Marketplace Directory...
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
