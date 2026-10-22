"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";

export default function BuyerDashboardPage() {
  const [activeTab, setActiveTab] = useState("Overview");

  const menu = [
    { label: "Overview", icon: "home" },
    { label: "My Requirements", icon: "file" },
    { label: "Quotations", icon: "layers" },
    { label: "Messages", icon: "message" },
    { label: "Saved Listings", icon: "heart" },
    { label: "Settings", icon: "settings" },
  ];

  return (
    <div className="dash">
      {/* Sidebar */}
      <aside className="dash-sidebar">
        <div className="side-eyebrow">Buyer Workspace</div>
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

      {/* Main Content Area */}
      <main className="dash-main">
        <div className="dash-title">
          <div>
            <h1>Buyer Dashboard</h1>
            <p>Track your active buying requirements, quotes received, and supplier negotiations.</p>
          </div>
          <Link href="/post">
            <button className="btn primary sm">
              <SvgIcon name="plus" size="sm" /> Post New RFQ
            </button>
          </Link>
        </div>

        {/* Top Stat Cards */}
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-head">
              <span>Active RFQs</span>
              <div className="stat-icon">
                <SvgIcon name="file" size="sm" />
              </div>
            </div>
            <div className="stat-value">3</div>
            <div className="stat-caption">Across 2 categories</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>New Quotations</span>
              <div className="stat-icon">
                <SvgIcon name="layers" size="sm" />
              </div>
            </div>
            <div className="stat-value">5</div>
            <div className="stat-caption">Awaiting your review</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Active Conversations</span>
              <div className="stat-icon">
                <SvgIcon name="message" size="sm" />
              </div>
            </div>
            <div className="stat-value">4</div>
            <div className="stat-caption">Direct supplier messages</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Saved Items</span>
              <div className="stat-icon">
                <SvgIcon name="heart" size="sm" />
              </div>
            </div>
            <div className="stat-value">12</div>
            <div className="stat-caption">Bookmarked listings</div>
          </div>
        </div>

        {/* Recent Quotes Section */}
        <div className="dash-grid">
          <section className="panel">
            <div className="panel-head">
              <h3>Recent Seller Quotations</h3>
              <Link href="/rfq/leads" className="text-link" style={{ fontSize: 12 }}>
                View all leads
              </Link>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Requirement</th>
                    <th>Bid Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Bharat Fasteners Ltd.</td>
                    <td>2,000 kg SS-304 Bolts</td>
                    <td>₹2,90,000 + 18% GST</td>
                    <td>
                      <span className="badge warning">Pending</span>
                    </td>
                    <td>
                      <Link href="/messages?with=Bharat%20Fasteners">
                        <button className="btn outline sm">Negotiate</button>
                      </Link>
                    </td>
                  </tr>
                  <tr>
                    <td>Southline Engineering</td>
                    <td>3-Phase Industrial Motor</td>
                    <td>₹44,000 Total</td>
                    <td>
                      <span className="badge verified">Accepted</span>
                    </td>
                    <td>
                      <Link href="/messages?with=Southline%20Engineering">
                        <button className="btn outline sm">Chat</button>
                      </Link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Live Activity</h3>
            </div>
            <div className="activity-row">
              <div className="activity-icon">
                <SvgIcon name="message" size="sm" />
              </div>
              <div>
                <h4>New message from Acme Textiles</h4>
                <p>We can dispatch 500 pieces by Friday.</p>
              </div>
            </div>
            <div className="activity-row">
              <div className="activity-icon">
                <SvgIcon name="layers" size="sm" />
              </div>
              <div>
                <h4>Quotation received</h4>
                <p>Deccan Paper Crafts sent a new quote.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
