"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { BuyerSideNav } from "@/components/preview/BuyerSideNav";
import type { BuyRequirementItem, QuotationItem } from "@/data/rfq/store";

function formatINR(value: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
}

const QUOTE_STATUS_BADGES: Record<string, { cls: string; label: string }> = {
  PENDING: { cls: "warning", label: "Pending" },
  ACCEPTED: { cls: "verified", label: "Accepted" },
  REJECTED: { cls: "danger", label: "Rejected" },
};

export default function BuyerDashboardPage() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [rfqs, setRfqs] = useState<BuyRequirementItem[]>([]);
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/rfq").then((r) => r.json()),
      fetch("/api/quotations").then((r) => r.json()),
    ])
      .then(([rfqRes, quoteRes]) => {
        if (cancelled) return;
        if (rfqRes?.success) setRfqs(rfqRes.data);
        if (quoteRes?.success) setQuotes(quoteRes.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const pendingQuotesCount = useMemo(
    () => quotes.filter((q) => q.status === "PENDING").length,
    [quotes]
  );
  const activeRfqCount = useMemo(
    () => rfqs.filter((r) => r.status === "OPEN" || r.status === "QUOTED").length,
    [rfqs]
  );

  // Recent quotations joined to their requirement, for the comparison deep-link.
  const recentQuotes = useMemo(() => {
    return [...quotes]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 4)
      .map((q) => ({ quote: q, rfq: rfqs.find((r) => r.id === q.requirementId) }));
  }, [quotes, rfqs]);

  return (
    <div className="dash">
      {/* Sidebar */}
      <BuyerSideNav active={activeTab} quotesCount={pendingQuotesCount} onSelect={setActiveTab} />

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
            <div className="stat-value">{activeRfqCount}</div>
            <div className="stat-caption">Receiving seller bids</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>New Quotations</span>
              <div className="stat-icon">
                <SvgIcon name="layers" size="sm" />
              </div>
            </div>
            <div className="stat-value">{pendingQuotesCount}</div>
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
              <Link href="/buyer/quotes" className="text-link" style={{ fontSize: 12 }}>
                Compare quotations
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
                  {recentQuotes.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ whiteSpace: "normal" }}>
                        No quotations yet — browse{" "}
                        <Link href="/rfq/leads" className="text-link">
                          live requirements
                        </Link>{" "}
                        to invite bids.
                      </td>
                    </tr>
                  ) : (
                    recentQuotes.map(({ quote, rfq }) => {
                      const badge = QUOTE_STATUS_BADGES[quote.status] || QUOTE_STATUS_BADGES.PENDING;
                      return (
                        <tr key={quote.id}>
                          <td>{quote.sellerBusinessName}</td>
                          <td>{rfq ? rfq.title : quote.requirementId}</td>
                          <td>
                            {formatINR(quote.quoteAmount)} + {quote.gstRate}% GST
                          </td>
                          <td>
                            <span className={`badge ${badge.cls}`}>{badge.label}</span>
                          </td>
                          <td>
                            <Link
                              href={`/buyer/quotes?rfq=${quote.requirementId}&q=${quote.id}`}
                              style={{ display: "inline-flex" }}
                            >
                              <button className="btn outline sm">Compare</button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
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
                <p>Ludhiana Steel Traders sent a new bid for the SS-304 bolts.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
