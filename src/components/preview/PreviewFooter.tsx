import React from "react";
import Link from "next/link";
import { SvgIcon } from "./SvgIcon";

export function PreviewFooter() {
  return (
    <>
      <footer className="footer">
        <div className="container">
          <div className="footer-main">
            <div>
              <Link href="/" className="brand">
                <span className="brandmark">
                  <b>M</b>
                </span>
                <span className="brandname">
                  MERCHANT OF INDIA
                  <small>BUSINESS INDIA</small>
                </span>
              </Link>
              <p>
                Bringing buyers, suppliers and service providers together across India.
                Discover, enquire and grow with confidence.
              </p>
            </div>

            <div className="footer-col">
              <h4>Marketplace</h4>
              <Link href="/products">Products</Link>
              <Link href="/services">Services</Link>
              <Link href="/suppliers">Suppliers</Link>
              <Link href="/post">Post a Requirement</Link>
            </div>

            <div className="footer-col">
              <h4>For Businesses</h4>
              <Link href="/seller">Seller Dashboard</Link>
              <Link href="/seller/onboarding">Become a Seller</Link>
              <Link href="/buyer">Buyer Dashboard</Link>
              <Link href="/messages">Messages</Link>
            </div>

            <div className="footer-col">
              <h4>Explore</h4>
              <Link href="/pricing">Pricing &amp; Plans</Link>
              <Link href="/admin">Admin Console</Link>
              <Link href="/search">All-India Search</Link>
              <span style={{ fontSize: 12, color: "#a9b5c7" }}>Language: English / हिंदी / తెలుగు</span>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© 2026 Merchant of India. Pan-India B2B &amp; B2C Commerce Discovery.</span>
            <span>Independent buyer-supplier negotiation · Zero commission on goods deals.</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <div className="mobile-bottom-nav">
        <Link href="/" style={{ textDecoration: "none", flex: 1, display: "flex" }}>
          <button>
            <SvgIcon name="home" size="sm" />
            <span>Home</span>
          </button>
        </Link>
        <Link href="/products" style={{ textDecoration: "none", flex: 1, display: "flex" }}>
          <button>
            <SvgIcon name="bag" size="sm" />
            <span>Catalog</span>
          </button>
        </Link>
        <Link href="/post" style={{ textDecoration: "none", flex: 1, display: "flex" }}>
          <button className="central">
            <span>
              <SvgIcon name="plus" size="sm" />
            </span>
            <span style={{ marginTop: 2 }}>Post RFQ</span>
          </button>
        </Link>
        <Link href="/messages" style={{ textDecoration: "none", flex: 1, display: "flex" }}>
          <button>
            <SvgIcon name="message" size="sm" />
            <span>Messages</span>
          </button>
        </Link>
        <Link href="/buyer" style={{ textDecoration: "none", flex: 1, display: "flex" }}>
          <button>
            <SvgIcon name="user" size="sm" />
            <span>Account</span>
          </button>
        </Link>
      </div>
    </>
  );
}
