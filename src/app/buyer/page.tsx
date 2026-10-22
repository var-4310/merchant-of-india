"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { BuyerSideNav } from "@/components/preview/BuyerSideNav";
import type { BuyRequirementItem, QuotationItem } from "@/data/rfq/store";

/** Notification feed row shape (src/modules/messaging/notifications.ts). */
interface ConsumerNotification {
  id: string;
  eventType: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

function relativeTime(iso: string): string {
  try {
    const deltaMs = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(deltaMs) || deltaMs < 0) return "Just now";
    const mins = Math.floor(deltaMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} hr ago`;
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  } catch {
    return "Just now";
  }
}

function formatINR(value: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
}

const QUOTE_STATUS_BADGES: Record<string, { cls: string; label: string }> = {
  PENDING: { cls: "warning", label: "Pending" },
  ACCEPTED: { cls: "verified", label: "Accepted" },
  REJECTED: { cls: "danger", label: "Rejected" },
};

/** Notification event type → preview icon + colortone. */
const ALERT_ICON: Record<string, { icon: string }> = {
  QUOTATION_RECEIVED: { icon: "layers" },
  QUOTATION_DECISION: { icon: "shield" },
  RFQ_MATCH: { icon: "file" },
  MESSAGE_NEW: { icon: "message" },
};

export default function BuyerDashboardPage() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [rfqs, setRfqs] = useState<BuyRequirementItem[]>([]);
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [notifications, setNotifications] = useState<ConsumerNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/rfq").then((r) => r.json()),
      fetch("/api/quotations").then((r) => r.json()),
      fetch("/api/notifications").then((r) => r.json()).catch(() => null),
    ])
      .then(([rfqRes, quoteRes, notifRes]) => {
        if (cancelled) return;
        if (rfqRes?.success) setRfqs(rfqRes.data);
        if (quoteRes?.success) setQuotes(quoteRes.data);
        if (notifRes?.success && notifRes.data) {
          setNotifications(notifRes.data.notifications || []);
          setUnread(notifRes.data.unread || 0);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function markAllRead() {
    if (marking || unread === 0) return;
    setMarking(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (json?.success) {
        setUnread(json.data.unread ?? 0);
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch {
      // Silent: alerts chip is non-critical UI.
    } finally {
      setMarking(false);
    }
  }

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

  const activityFeed = useMemo(() => notifications.slice(0, 4), [notifications]);

  return (
    <div className="dash">
      {/* Sidebar */}
      <BuyerSideNav active={activeTab} quotesCount={pendingQuotesCount} onSelect={setActiveTab} />

      {/* Main Content Area */}
      <main className="dash-main">
        <div className="dash-title">
          <div>
            <h1>
              Buyer Dashboard
              {unread > 0 ? (
                <span className="badge warning" style={{ fontSize: 11, marginLeft: 10, verticalAlign: "middle" }}>
                  {unread} unread alert{unread === 1 ? "" : "s"}
                </span>
              ) : null}
            </h1>
            <p>Track your active buying requirements, quotes received, and supplier negotiations.</p>
          </div>
          <Link href="/messages" className="btn outline sm" aria-label="Open conversations and alerts">
            <SvgIcon name="bell" size="sm" />{" "}
            {unread > 0 ? `Alerts (${unread})` : "Alerts"}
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
              <h3>
                Live Activity
                {unread > 0 ? (
                  <span className="badge warning" style={{ marginLeft: 8, fontSize: 10 }}>
                    {unread} new
                  </span>
                ) : null}
              </h3>
              {unread > 0 ? (
                <button
                  className="text-link"
                  style={{ background: "none", border: 0, cursor: "pointer", fontSize: 12 }}
                  onClick={markAllRead}
                  disabled={marking}
                >
                  {marking ? "Marking…" : "Mark all read"}
                </button>
              ) : null}
            </div>

            {activityFeed.length === 0 ? (
              <>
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
              </>
            ) : (
              activityFeed.map((n) => {
                const icon = ALERT_ICON[n.eventType]?.icon || "bell";
                return (
                  <div key={n.id} className="activity-row" style={{ opacity: n.read ? 0.75 : 1 }}>
                    <div className="activity-icon" style={{ position: "relative" }}>
                      <SvgIcon name={icon} size="sm" />
                      {!n.read ? (
                        <span
                          aria-hidden
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 4,
                            width: 7,
                            height: 7,
                            borderRadius: "50%",
                            background: "var(--orange)",
                          }}
                        />
                      ) : null}
                    </div>
                    <div>
                      <h4>{n.title}</h4>
                      <p>{n.body}</p>
                    </div>
                    <time>{relativeTime(n.createdAt)}</time>
                  </div>
                );
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
