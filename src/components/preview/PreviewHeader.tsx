"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SvgIcon } from "./SvgIcon";

function NavRow() {
  const pathname = usePathname();
  const navLinks = [
    { href: "/products", label: "Products" },
    { href: "/services", label: "Services" },
    { href: "/suppliers", label: "Suppliers" },
    { href: "/post", label: "Post a Requirement" },
    { href: "/seller", label: "For Sellers" },
  ];

  return (
    <nav className="navrow">
      <div className="container navrow-inner">
        {navLinks.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`navlink ${isActive ? "active" : ""}`}
            >
              {item.label}
            </Link>
          );
        })}

        <div className="nav-right">
          <span className="nav-status-dot"></span> Independent B2B connections
        </div>

        <Link
          href="/admin"
          className="admin-quick"
          style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#8592a3" }}
        >
          Admin preview <SvgIcon name="right" size="sm" />
        </Link>
      </div>
    </nav>
  );
}

export function PreviewHeader() {
  const [mode, setMode] = useState<"buying" | "selling">("buying");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/products", label: "Products" },
    { href: "/services", label: "Services" },
    { href: "/suppliers", label: "Suppliers" },
    { href: "/post", label: "Post a Requirement" },
    { href: "/seller", label: "For Sellers" },
  ];

  return (
    <>
      {/* Top Announcement Bar */}
      <div className="announcement">
        <div className="container">
          <span>
            <span className="announcement-dot"></span> Designed for{" "}
            <strong>India&apos;s growing businesses.</strong>
          </span>
          <span className="announcement-right">
            Discover &nbsp;·&nbsp; Enquire &nbsp;·&nbsp; Connect
          </span>
        </div>
      </div>

      {/* Main Header */}
      <header className="header">
        <div className="container topbar">
          <button
            className="mobile-menu"
            aria-label="Open navigation menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <SvgIcon name="menu" size="lg" />
          </button>

          {/* Brand Logo & Name */}
          <Link href="/" className="brand">
            <span className="brandmark">
              <b>M</b>
            </span>
            <span className="brandname">
              MERCHANT OF INDIA
              <small>BUSINESS INDIA</small>
            </span>
          </Link>

          {/* Header Action Controls */}
          <div className="header-actions">
            {/* Buying / Selling Mode Switch */}
            <div className="mode-switch" aria-label="Workspace mode">
              <button
                className={mode === "buying" ? "active" : ""}
                onClick={() => setMode("buying")}
              >
                I&apos;m buying
              </button>
              <button
                className={mode === "selling" ? "active" : ""}
                onClick={() => setMode("selling")}
              >
                I&apos;m selling
              </button>
            </div>

            {/* Language Selector */}
            <Link
              href="/search"
              className="icon-btn language"
              aria-label="Select interface language"
              title="All-India discovery"
            >
              <SvgIcon name="globe" />
            </Link>

            {/* Messages Inbox */}
            <Link
              href="/messages"
              className="icon-btn inbox"
              aria-label="Open messages"
              title="Direct supplier messages"
            >
              <SvgIcon name="message" />
            </Link>

            {/* Auth Buttons */}
            <Link href="/auth/login" className="btn text-login">
              Log in
            </Link>
            <Link href="/auth/login" className="btn dark register-button">
              Get started <SvgIcon name="right" size="sm" />
            </Link>
          </div>
        </div>

        {/* Global Navigation Row */}
        <Suspense fallback={<div style={{ height: 50 }} />}>
          <NavRow />
        </Suspense>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Link href="/" className="brand" onClick={() => setMobileMenuOpen(false)}>
                <span className="brandmark"><b>M</b></span>
                <span className="brandname">MERCHANT OF INDIA</span>
              </Link>
              <button
                style={{ background: "none", border: 0, padding: 8, cursor: "pointer" }}
                onClick={() => setMobileMenuOpen(false)}
              >
                <SvgIcon name="x" size="lg" />
              </button>
            </div>

            <div className="drawer-links">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ textDecoration: "none" }}
                >
                  <button>{item.label}</button>
                </Link>
              ))}
              <Link href="/buyer" onClick={() => setMobileMenuOpen(false)}>
                <button>Buyer Dashboard</button>
              </Link>
              <Link href="/seller" onClick={() => setMobileMenuOpen(false)}>
                <button>Seller Dashboard</button>
              </Link>
              <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                <button>Admin Console</button>
              </Link>
              <Link href="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                <button style={{ color: "var(--orange)", fontWeight: "bold" }}>Sign In / Register</button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
