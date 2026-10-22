"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SvgIcon } from "./SvgIcon";
import { NotificationBadge } from "./NotificationBadge";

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
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Sync state after mount without violating react-hooks/set-state-in-effect
    const frameId = requestAnimationFrame(() => {
      try {
        const currentTheme = document.documentElement.dataset.theme;
        if (currentTheme) {
          setIsDark(currentTheme === "dark");
        } else {
          const saved = localStorage.getItem("preview_theme");
          if (saved) {
            setIsDark(saved === "dark");
            document.documentElement.dataset.theme = saved;
          } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
            setIsDark(true);
            document.documentElement.dataset.theme = "dark";
          }
        }
      } catch {
        // fallback silently
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    const nextTheme = nextDark ? "dark" : "light";
    setIsDark(nextDark);
    try {
      document.documentElement.dataset.theme = nextTheme;
      localStorage.setItem("preview_theme", nextTheme);
    } catch {
      // fallback silently
    }
  };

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

            {/* Light / Dark Mode Toggle */}
            <button
              className="theme-toggle"
              type="button"
              data-action="theme"
              aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
              aria-pressed={isDark}
              title={`Switch to ${isDark ? "light" : "dark"} mode`}
              onClick={toggleTheme}
            >
              <SvgIcon name={isDark ? "sun" : "moon"} size="sm" />
              <span className="theme-label">{isDark ? "Light" : "Dark"} mode</span>
            </button>

            {/* Messages Inbox (with unread alerts badge) */}
            <Link
              href="/messages"
              className="icon-btn inbox"
              aria-label="Open messages"
              title="Direct supplier messages"
              style={{ position: "relative" }}
            >
              <SvgIcon name="message" />
              <NotificationBadge />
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
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                }}
              >
                <span>Theme: {isDark ? "Dark Mode" : "Light Mode"}</span>
                <SvgIcon name={isDark ? "sun" : "moon"} size="sm" />
              </button>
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
