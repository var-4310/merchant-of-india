"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { ProductCard } from "@/components/preview/ProductCard";
import { SupplierCard } from "@/components/preview/SupplierCard";
import {
  PREVIEW_PRODUCTS,
  PREVIEW_SUPPLIERS,
  PREVIEW_CATEGORIES,
} from "@/data/previewCatalog";
import { getPlaceholderImage } from "@/data/imageAssets";

export default function HomePage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useState("All India");
  const [miniRfqInput, setMiniRfqInput] = useState("");

  const productsOnly = PREVIEW_PRODUCTS.filter((p) => p.kind === "Product").slice(0, 4);
  const servicesOnly = PREVIEW_PRODUCTS.filter((p) => p.kind === "Service");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.set("q", searchQuery);
    if (location !== "All India") params.set("state", location);
    router.push(`/search?${params.toString()}`);
  }

  function handleMiniRfq(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/post?item=${encodeURIComponent(miniRfqInput)}`);
  }

  return (
    <main className="home-page">
      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-content">
            <div className="hero-pill">
              <SvgIcon name="sparkles" size="sm" />
              India&apos;s B2B discovery platform <span className="pill-sep"></span> Built to connect
            </div>
            <h1>
              Find the right partner.<br />
              <em>Grow what&apos;s next.</em>
            </h1>
            <p className="hero-sub">
              One place to discover products, explore services, and connect with suppliers across India.
              No middlemen. Just better business connections.
            </p>

            <div className="search-title">What are you looking for today?</div>
            <form className="hero-search" id="heroSearch" onSubmit={handleSearch}>
              <div className="search-term">
                <SvgIcon name="search" size="lg" />
                <input
                  name="q"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Try 'cotton fabrics' or 'industrial motors'"
                  aria-label="Search products, services or suppliers"
                />
              </div>
              <select
                name="loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Search location"
              >
                {["All India", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi", "Karnataka"].map(
                  (v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  )
                )}
              </select>
              <button type="submit" className="btn primary">
                Explore <SvgIcon name="right" size="sm" />
              </button>
            </form>

            <div className="popular-keywords">
              <span>Popular:</span>
              {[
                ["Textiles", "Textiles"],
                ["Machinery", "Machinery"],
                ["Business services", "Professional Services"],
              ].map(([label, query]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => router.push(`/search?q=${encodeURIComponent(query)}`)}
                >
                  {label} <SvgIcon name="right" size="sm" />
                </button>
              ))}
            </div>

            <div className="hero-ctas">
              <Link href="/suppliers">
                <button className="btn dark">
                  <SvgIcon name="users" size="sm" /> Find suppliers
                </button>
              </Link>
              <Link href="/post">
                <button className="btn outline">
                  <SvgIcon name="plus" size="sm" /> Post a requirement
                </button>
              </Link>
            </div>
          </div>

          {/* Hero Right Visual Stack */}
          <div className="hero-display">
            <div className="display-ring one"></div>
            <div className="display-ring two"></div>
            <div className="display-dots"></div>
            <div className="display-label top-label">
              MADE FOR THE WAY INDIA DOES BUSINESS <span>↗</span>
            </div>

            {/* Showcase Main Card */}
            <div className="display-card showcase-card">
              <div className="showcase-art">
                <span className="art-sticker">
                  <SvgIcon name="verified" size="sm" /> Verified
                </span>
                <Image
                  src={getPlaceholderImage("textiles")}
                  alt="Textiles showcase"
                  width={318}
                  height={288}
                  unoptimized
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div className="showcase-description">
                <div>
                  <span className="showcase-overline">POPULAR IN TEXTILES</span>
                  <strong>Premium cotton apparel</strong>
                  <span>From manufacturers in Tamil Nadu</span>
                </div>
                <div className="showcase-up">
                  <SvgIcon name="right" />
                </div>
              </div>
            </div>

            {/* Supplier Float Card */}
            <div className="display-card supplier-float">
              <div className="supplier-float-icon">
                <SvgIcon name="briefcase" size="lg" />
              </div>
              <div>
                <span className="showcase-overline">MEET YOUR NEXT SUPPLIER</span>
                <strong>Business, meet opportunity.</strong>
                <span>Explore verified profiles</span>
              </div>
              <SvgIcon name="right" size="sm" />
            </div>

            {/* Small Float Badge */}
            <div className="display-card small-float">
              <SvgIcon name="check" size="sm" /> Direct business enquiries <span className="small-float-dot"></span>
            </div>

            <div className="display-label bottom-label">SEARCH &nbsp; / &nbsp; DISCOVER &nbsp; / &nbsp; CONNECT</div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <div className="trust-strip">
        <div className="container trust-strip-inner">
          <strong>BUILT AROUND TRUST</strong>
          <div className="trust-item">
            <SvgIcon name="shield" /> Business verification signals
          </div>
          <div className="trust-item">
            <SvgIcon name="message" /> Direct enquiries
          </div>
          <div className="trust-item">
            <SvgIcon name="file" /> Structured quotations
          </div>
          <div className="trust-item">
            <SvgIcon name="globe" /> All-India discovery
          </div>
        </div>
      </div>

      {/* Categories Grid */}
      <section className="section categories-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">EXPLORE OPPORTUNITIES</div>
              <h2>Made for every industry</h2>
              <p>Find what you need, whatever your business.</p>
            </div>
            <Link href="/products" className="text-link">
              Explore all categories <SvgIcon name="right" size="sm" />
            </Link>
          </div>

          <div className="categories-grid">
            {PREVIEW_CATEGORIES.map((cat, i) => (
              <button
                key={cat.name}
                className={`category-card category-item-${i}`}
                onClick={() => router.push(`/products?category=${encodeURIComponent(cat.name)}`)}
              >
                <span
                  className="category-icon"
                  style={{ "--tone": cat.bg, "--ink": cat.fg } as React.CSSProperties}
                >
                  <SvgIcon name={cat.icon} />
                </span>
                <strong>{cat.name}</strong>
                <span className="category-arrow">
                  <SvgIcon name="right" size="sm" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Products Section */}
      <section className="section alt products-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">THE MARKETPLACE EDIT</div>
              <h2>Products worth discovering</h2>
              <p>Explore products from businesses across the country.</p>
            </div>
            <Link href="/products" className="text-link">
              View all products <SvgIcon name="right" size="sm" />
            </Link>
          </div>

          <div className="product-grid">
            {productsOnly.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>

          <div className="browse-bar">
            <div>
              <SvgIcon name="sparkles" />{" "}
              <span>From sourcing to discovery, find your next opportunity here.</span>
            </div>
            <Link href="/products">
              <button className="btn outline">
                Explore all products <SvgIcon name="right" size="sm" />
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="section services-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">GOOD BUSINESS NEEDS GOOD PEOPLE</div>
              <h2>Services to move you forward</h2>
              <p>Connect with experts who can help you get things done.</p>
            </div>
            <Link href="/services" className="text-link">
              Explore services <SvgIcon name="right" size="sm" />
            </Link>
          </div>

          <div className="product-grid">
            {servicesOnly.map((s) => (
              <ProductCard key={s.id} product={s} />
            ))}
          </div>
        </div>
      </section>

      {/* Suppliers Section */}
      <section className="section alt suppliers-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">CONNECTIONS THAT COUNT</div>
              <h2>Businesses you can explore</h2>
              <p>Get to know suppliers through profiles, ratings and response signals.</p>
            </div>
            <Link href="/suppliers" className="text-link">
              See all suppliers <SvgIcon name="right" size="sm" />
            </Link>
          </div>

          <div className="supplier-grid">
            {PREVIEW_SUPPLIERS.slice(0, 3).map((sup) => (
              <SupplierCard key={sup.id} supplier={sup} />
            ))}
          </div>
        </div>
      </section>

      {/* RFQ Band */}
      <section className="section rfq-section">
        <div className="container">
          <div className="rfq-band">
            <div className="rfq-decoration"></div>
            <div>
              <div className="band-kicker">
                <SvgIcon name="sparkles" size="sm" /> CAN&apos;T FIND YOUR EXACT MATCH?
              </div>
              <h2>
                Tell the market <em>what you need.</em>
              </h2>
              <p>
                Post a buying requirement in four easy steps and explore quotations in one place.
              </p>
              <div className="band-features">
                <span>
                  <SvgIcon name="check" size="sm" /> Describe your need
                </span>
                <span>
                  <SvgIcon name="check" size="sm" /> Receive quotations
                </span>
              </div>
            </div>

            <div className="mini-rfq">
              <p className="small strong">
                Start with a product or service
              </p>
              <form onSubmit={handleMiniRfq} className="mini-rfq-form">
                <input
                  aria-label="Product or service"
                  placeholder="e.g. 500 cotton t-shirts"
                  value={miniRfqInput}
                  onChange={(e) => setMiniRfqInput(e.target.value)}
                />
                <button type="submit" className="btn primary">
                  Post requirement <SvgIcon name="right" size="sm" />
                </button>
              </form>
              <p className="tiny muted">
                No purchase or payment required. Direct supplier negotiations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Seller CTA Banner */}
      <section className="section seller-section">
        <div className="container">
          <div className="seller-cta">
            <div>
              <p className="eyebrow">
                FOR MANUFACTURERS, SELLERS &amp; EXPERTS
              </p>
              <h2>
                Your next customer<br />
                could be <em>right here.</em>
              </h2>
              <p>
                Create a business presence, showcase your offerings, and be discovered by buyers across India.
              </p>
              <Link href="/seller">
                <button className="btn primary">
                  Explore selling <SvgIcon name="right" size="sm" />
                </button>
              </Link>
            </div>
            <div className="seller-showcase">
              <div className="seller-chart-head">
                Your business at a glance <SvgIcon name="trend" />
              </div>
              <div className="seller-mini-card">
                <span>
                  <SvgIcon name="eye" size="sm" /> Profile visits
                </span>
                <strong>Discoverability</strong>
                <div className="bars">
                  <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
                </div>
                <small>Illustrative preview</small>
              </div>
              <div className="seller-toast">
                <SvgIcon name="verified" /> Reach interested buyers
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Steps */}
      <section className="section alt how-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">A SIMPLER WAY TO CONNECT</div>
              <h2>Three steps to better business</h2>
              <p>Designed to help you move from discovery to conversation.</p>
            </div>
          </div>

          <div className="steps-grid">
            {[
              ["search", "Find what fits", "Explore the right products, services and suppliers across all Indian states."],
              ["file", "Share your requirement", "Enquire directly or post what you need with quantity and target budget."],
              ["message", "Make a connection", "Compare responses, receive GST quotes and continue direct conversation."],
            ].map(([ico, t, d], k) => (
              <div key={t} className="how-step">
                <span className="step-no">0{k + 1}</span>
                <span className="how-icon">
                  <SvgIcon name={ico} />
                </span>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
