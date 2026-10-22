"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";

export default function SellerDashboardPage() {
  const [activeTab, setActiveTab] = useState("Overview");

  const menu = [
    { label: "Overview", icon: "home" },
    { label: "My Listings", icon: "bag" },
    { label: "Enquiries", icon: "message" },
    { label: "RFQ Opportunities", icon: "file" },
    { label: "Analytics", icon: "trending-up" },
    { label: "Verification", icon: "shield" },
    { label: "Settings", icon: "settings" },
  ];

  return (
    <div className="dash">
      {/* Sidebar */}
      <aside className="dash-sidebar">
        <div className="side-eyebrow">Seller Hub</div>
        {menu.map((item) => (
          <button
            key={item.label}
            className={`side-item ${activeTab === item.label ? "active" : ""}`}
            onClick={() => setActiveTab(item.label)}
          >
            <SvgIcon name={item.icon} size="sm" />
            <span>{item.label}</span>
          </button>
        ))}
      </aside>

      {/* Main Area */}
      <main className="dash-main">
        <div className="dash-title">
          <div>
            <h1>Seller Dashboard</h1>
            <p>Showcase products, respond to high-intent buyer leads, and manage quotations.</p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Link href="/pricing">
              <button className="btn outline sm">Upgrade Tier</button>
            </Link>
            <Link href="/seller/onboarding">
              <button className="btn primary sm">
                <SvgIcon name="plus" size="sm" /> Add New Listing
              </button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-head">
              <span>Catalog Views</span>
              <div className="stat-icon">
                <SvgIcon name="eye" size="sm" />
              </div>
            </div>
            <div className="stat-value">512</div>
            <div className="stat-caption">+18% this month</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Direct Enquiries</span>
              <div className="stat-icon">
                <SvgIcon name="message" size="sm" />
              </div>
            </div>
            <div className="stat-value">18</div>
            <div className="stat-caption">5 awaiting quote</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>RFQ Matches</span>
              <div className="stat-icon">
                <SvgIcon name="file" size="sm" />
              </div>
            </div>
            <div className="stat-value">6</div>
            <div className="stat-caption">2 fresh today</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Response Rate</span>
              <div className="stat-icon">
                <SvgIcon name="trending-up" size="sm" />
              </div>
            </div>
            <div className="stat-value">96%</div>
            <div className="stat-caption">Top rated seller signal</div>
          </div>
        </div>

        {/* Action Required Banner */}
        <div className="alert-block">
          <h3>
            <SvgIcon name="alert" size="sm" /> Action Required: GST Verification
          </h3>
          <div className="alert-item">
            <span>
              Submit your GSTIN and Udyam MSME certificate to unlock the green Verified Supplier Badge.
            </span>
            <Link href="/admin" style={{ marginLeft: "auto" }}>
              <button className="btn outline sm">Review Compliance</button>
            </Link>
          </div>
        </div>

        {/* RFQ Lead Board Link */}
        <div className="dash-grid">
          <section className="panel">
            <div className="panel-head">
              <h3>Inbound Buy Leads (RFQs)</h3>
              <Link href="/rfq/leads" className="text-link" style={{ fontSize: 12 }}>
                Open Lead Board
              </Link>
            </div>
            <div className="rfq-list">
              <div className="rfq-row">
                <div>
                  <h4>Need 2,000 kg Stainless Steel SS-304 Bolts</h4>
                  <p>Okhla, New Delhi · Target ₹2,80,000</p>
                </div>
                <Link href="/rfq/leads">
                  <button className="btn primary sm">Quote Bid</button>
                </Link>
              </div>
              <div className="rfq-row">
                <div>
                  <h4>500 Cotton T-Shirts Plain 180 GSM</h4>
                  <p>Mumbai, Maharashtra · Fast Delivery</p>
                </div>
                <Link href="/rfq/leads">
                  <button className="btn primary sm">Quote Bid</button>
                </Link>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Seller Tips &amp; Growth</h3>
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6 }}>
              Responding to buyer RFQs within 2 hours increases quotation win rates by over 65%. Ensure your
              specifications include GST breakdowns and clear freight terms.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
