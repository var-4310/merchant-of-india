"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { BuyerSideNav } from "@/components/preview/BuyerSideNav";
import type { BuyRequirementItem, QuotationItem, QuotationStatus } from "@/data/rfq/store";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatINR(value: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
}

function formatDate(value: string): string {
  if (!value) return "—";
  const datePart = value.split("T")[0];
  const [y, m, d] = datePart.split("-").map(Number);
  if (!y || !m || !d) return datePart;
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

const RFQ_STATUS_BADGES: Record<string, { cls: string; label: string }> = {
  OPEN: { cls: "info", label: "Receiving bids" },
  QUOTED: { cls: "warning", label: "Quoted" },
  ACCEPTED: { cls: "verified", label: "Accepted" },
  CLOSED: { cls: "neutral", label: "Closed" },
};

const QUOTE_STATUS_BADGES: Record<QuotationStatus, { cls: string; label: string }> = {
  PENDING: { cls: "warning", label: "Pending" },
  ACCEPTED: { cls: "verified", label: "Accepted" },
  REJECTED: { cls: "danger", label: "Rejected" },
};

type ToastState = { message: string; tone: "success" | "error" } | null;

function QuotesMatrix() {
  const searchParams = useSearchParams();
  const paramQuoteId = searchParams.get("q");
  const paramRfqId = searchParams.get("rfq");

  const [rfqs, setRfqs] = useState<BuyRequirementItem[]>([]);
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function showToast(message: string, tone: "success" | "error") {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  // Deep-link support: ?q=<quoteId> resolves to its requirement's matrix.
  const highlightRfqId = useMemo(() => {
    if (paramRfqId) return paramRfqId;
    const linked = quotes.find((q) => q.id === paramQuoteId);
    return linked ? linked.requirementId : null;
  }, [paramQuoteId, paramRfqId, quotes]);

  useEffect(() => {
    if (loading || !highlightRfqId) return;
    document
      .getElementById(`quote-matrix-${highlightRfqId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loading, highlightRfqId]);

  const pendingCount = quotes.filter((q) => q.status === "PENDING").length;

  // Lowest active invoice total across every pending bid (Buyer's global best).
  const bestOpenBid = useMemo(() => {
    const open = quotes.filter((q) => q.status === "PENDING");
    if (open.length === 0) return null;
    return open.reduce((low, q) => (q.totalAmount < low.totalAmount ? q : low), open[0]);
  }, [quotes]);

  // RFQ groups that actually carry quotations -> comparison matrices.
  const matrices = useMemo(() => {
    return rfqs
      .map((rfq) => ({
        rfq,
        groupQuotes: quotes
          .filter((q) => q.requirementId === rfq.id)
          .sort((a, b) => a.totalAmount - b.totalAmount),
      }))
      .filter((m) => m.groupQuotes.length > 0);
  }, [rfqs, quotes]);

  const emptyBidRfqs = rfqs.filter(
    (r) => r.quotesCount === 0 && !quotes.some((q) => q.requirementId === r.id)
  );

  async function updateQuoteStatus(quoteId: string, next: "ACCEPTED" | "REJECTED") {
    setBusyId(quoteId);
    try {
      const res = await fetch("/api/quotations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotationId: quoteId, status: next }),
      });
      const json = await res.json();
      if (json?.success && json.data?.quotation) {
        const updated: QuotationItem = json.data.quotation;
        setQuotes((prev) => prev.map((q) => (q.id === quoteId ? updated : q)));
        if (json.data.requirement) {
          setRfqs((prev) =>
            prev.map((r) => (r.id === json.data.requirement.id ? json.data.requirement : r))
          );
        }
        showToast(
          next === "ACCEPTED"
            ? `Quotation accepted — ${updated.sellerBusinessName} awarded the requirement.`
            : `Quotation from ${updated.sellerBusinessName} rejected.`,
          "success"
        );
      } else {
        showToast(json?.error?.message || "Could not update the quotation status.", "error");
      }
    } catch {
      showToast("Network error while updating the quotation.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="dash">
      <BuyerSideNav active="Quotes" quotesCount={pendingCount} />

      <main className="dash-main">
        <div className="dash-title">
          <div>
            <h1>Quotation Comparison Matrix</h1>
            <p>
              Compare seller bids side by side across your RFQs — base rates, GST breakdowns,
              invoice totals, validity and terms — then award the requirement.
            </p>
          </div>
          <Link href="/post">
            <button className="btn primary sm">
              <SvgIcon name="plus" size="sm" /> Post New RFQ
            </button>
          </Link>
        </div>

        {/* Decision snapshot */}
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-head">
              <span>Quotations Received</span>
              <div className="stat-icon">
                <SvgIcon name="layers" size="sm" />
              </div>
            </div>
            <div className="stat-value">{loading ? "—" : quotes.length}</div>
            <div className="stat-caption">Across {rfqs.length || 0} requirements</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Pending Review</span>
              <div className="stat-icon">
                <SvgIcon name="clock" size="sm" />
              </div>
            </div>
            <div className="stat-value">{loading ? "—" : pendingCount}</div>
            <div className="stat-caption">Awaiting your decision</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Awarded</span>
              <div className="stat-icon">
                <SvgIcon name="verified" size="sm" />
              </div>
            </div>
            <div className="stat-value">
              {loading ? "—" : quotes.filter((q) => q.status === "ACCEPTED").length}
            </div>
            <div className="stat-caption">Quotations accepted</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span>Best Open Bid</span>
              <div className="stat-icon">
                <SvgIcon name="star" size="sm" />
              </div>
            </div>
            <div className="stat-value">
              {loading || !bestOpenBid ? (loading ? "—" : "—") : formatINR(bestOpenBid.totalAmount)}
            </div>
            <div className="stat-caption">
              {bestOpenBid ? `${bestOpenBid.sellerBusinessName} · lowest invoice total` : "No active bids"}
            </div>
          </div>
        </div>

        {/* Comparison matrices per requirement */}
        {matrices.map(({ rfq, groupQuotes }) => {
          const activeQuotes = groupQuotes.filter((q) => q.status !== "REJECTED");
          const bestQuoteId =
            activeQuotes.length > 0
              ? activeQuotes.reduce((low, q) => (q.totalAmount < low.totalAmount ? q : low), activeQuotes[0])
                  .id
              : null;
          const hasAccepted = groupQuotes.some((q) => q.status === "ACCEPTED");
          const rfqBadge = RFQ_STATUS_BADGES[rfq.status] || RFQ_STATUS_BADGES.OPEN;
          const isHighlighted = highlightRfqId === rfq.id;

          return (
            <section
              key={rfq.id}
              id={`quote-matrix-${rfq.id}`}
              className="panel"
              style={{
                marginBottom: 20,
                ...(isHighlighted
                  ? { borderColor: "var(--orange)", boxShadow: "0 0 0 3px rgba(255,153,51,.16)" }
                  : {}),
              }}
            >
              <div className="panel-head">
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h3 style={{ fontSize: 17 }}>{rfq.title}</h3>
                  <span className="badge neutral">{rfq.categoryName}</span>
                  <span className={`badge ${rfqBadge.cls}`}>{rfqBadge.label}</span>
                </div>
                <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>
                  {groupQuotes.length} bid{groupQuotes.length === 1 ? "" : "s"} ·{" "}
                  {bestQuoteId
                    ? `lowest ${formatINR(
                        groupQuotes.find((q) => q.id === bestQuoteId)!.totalAmount
                      )}`
                    : "no active bids"}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px 22px",
                  marginBottom: 14,
                  fontSize: 12,
                  color: "var(--muted)",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <SvgIcon name="box" size="sm" /> {rfq.quantity} {rfq.unit}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <SvgIcon name="pin" size="sm" /> {rfq.deliveryCity}, {rfq.deliveryState} —{" "}
                  {rfq.deliveryPincode}
                </span>
                {rfq.targetBudget ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <SvgIcon name="briefcase" size="sm" /> Target budget {formatINR(rfq.targetBudget)}
                  </span>
                ) : null}
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <SvgIcon name="calendar" size="sm" /> Posted {formatDate(rfq.createdAt)}
                </span>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Base Quote</th>
                      <th>GST Rate</th>
                      <th>GST Amount</th>
                      <th>Invoice Total</th>
                      <th>Valid Until</th>
                      <th>Delivery &amp; Terms</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupQuotes.map((q) => {
                      const isBest = q.id === bestQuoteId;
                      const quoteBadge = QUOTE_STATUS_BADGES[q.status];
                      const unitRate = rfq.quantity > 0 ? q.quoteAmount / rfq.quantity : 0;
                      return (
                        <tr key={q.id} style={isBest ? { background: "rgba(255,153,51,.08)" } : undefined}>
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                              <span>{q.sellerBusinessName}</span>
                              {q.sellerVerified ? (
                                <span className="badge verified">
                                  <SvgIcon name="verified" size="sm" /> GST Verified
                                </span>
                              ) : (
                                <span className="badge neutral">Unverified</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                              <span>{formatINR(q.quoteAmount)}</span>
                              {unitRate > 0 ? (
                                <span className="tiny muted">
                                  ≈ {formatINR(Math.round(unitRate * 100) / 100)} / {rfq.unit.replace(/s$/, "")}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td>{q.gstRate}%</td>
                          <td>{formatINR(q.gstAmount)}</td>
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                              <strong>{formatINR(q.totalAmount)}</strong>
                              {isBest ? (
                                <span className="badge premium">
                                  <SvgIcon name="star" size="sm" /> Best Value
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td>{formatDate(q.validUntil)}</td>
                          <td>
                            <div
                              title={q.terms}
                              style={{
                                maxWidth: 250,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {q.terms}
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${quoteBadge.cls}`}>{quoteBadge.label}</span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 7 }}>
                              {q.status === "PENDING" ? (
                                <>
                                  <button
                                    className="btn green sm"
                                    disabled={busyId === q.id || hasAccepted}
                                    title={
                                      hasAccepted
                                        ? "Another quotation for this requirement is already accepted"
                                        : undefined
                                    }
                                    onClick={() => updateQuoteStatus(q.id, "ACCEPTED")}
                                  >
                                    <SvgIcon name="check" size="sm" /> Accept
                                  </button>
                                  <button
                                    className="btn danger sm"
                                    disabled={busyId === q.id}
                                    onClick={() => updateQuoteStatus(q.id, "REJECTED")}
                                  >
                                    Reject
                                  </button>
                                </>
                              ) : null}
                              <Link href={`/messages?with=${encodeURIComponent(q.sellerBusinessName)}`}>
                                <button className="btn outline sm">
                                  <SvgIcon name="message" size="sm" /> Chat
                                </button>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        {/* Requirements still waiting for seller bids */}
        {emptyBidRfqs.length > 0 ? (
          <section className="panel" style={{ marginBottom: 20 }}>
            <div className="panel-head">
              <h3>Awaiting Seller Bids</h3>
            </div>
            {emptyBidRfqs.map((r) => (
              <div key={r.id} className="rfq-row" style={{ marginBottom: 10 }}>
                <div>
                  <h4>{r.title}</h4>
                  <p>
                    {r.quantity} {r.unit} · {r.deliveryCity}, {r.deliveryState} · posted{" "}
                    {formatDate(r.createdAt)} — sellers matching your requirement are being notified.
                  </p>
                </div>
                <Link href={`/rfq/leads?rfq=${r.id}`}>
                  <button className="btn outline sm">View requirement</button>
                </Link>
              </div>
            ))}
          </section>
        ) : null}

        {!loading && matrices.length === 0 ? (
          <section className="panel" style={{ textAlign: "center", padding: "44px 22px" }}>
            <h3>No quotations yet</h3>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
              Once sellers bid on your RFQs, their quotations appear here for side-by-side comparison.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>
              <Link href="/post">
                <button className="btn primary sm">Post New RFQ</button>
              </Link>
              <Link href="/rfq/leads">
                <button className="btn outline sm">View Live Requirements</button>
              </Link>
            </div>
          </section>
        ) : null}
      </main>

      {toast ? (
        <div className="toast-wrap" role="status">
          <div className="toast">
            <SvgIcon name={toast.tone === "success" ? "verified" : "alert"} size="sm" />
            <span
              style={
                toast.tone === "error" ? { color: "#ffd3d3" } : undefined
              }
            >
              {toast.message}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function BuyerQuotesPage() {
  return (
    <Suspense
      fallback={
        <div className="dash">
          <aside className="dash-sidebar" />
          <main className="dash-main">
            <p className="muted" style={{ fontSize: 13 }}>
              Loading your quotations…
            </p>
          </main>
        </div>
      }
    >
      <QuotesMatrix />
    </Suspense>
  );
}
