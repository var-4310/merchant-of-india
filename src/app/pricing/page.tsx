"use client";

import React from "react";
import Link from "next/link";
import { SvgIcon } from "@/components/preview/SvgIcon";

export default function PricingPage() {
  const plans = [
    {
      name: "Starter Directory",
      price: "₹0",
      period: "forever free",
      description: "Ideal for local suppliers getting started with basic digital discovery.",
      features: [
        "Up to 5 Product/Service listings",
        "Public directory listing",
        "Receive direct buyer RFQs",
        "Standard search placement",
      ],
      popular: false,
      cta: "Current Free Tier",
      buttonClass: "btn outline wide",
    },
    {
      name: "Growth Supplier",
      price: "₹1,499",
      period: "/ month + 18% GST",
      description: "For established businesses looking to dominate search and access instant buy leads.",
      features: [
        "Unlimited Product/Service listings",
        "Top 3 priority placement in category search",
        "Instant SMS/WhatsApp lead alerts",
        "Direct RFQ quote submissions",
        "Official GST Verified Supplier Badge",
        "Dedicated Buyer Enquiries inbox",
      ],
      popular: true,
      cta: "Upgrade to Growth",
      buttonClass: "btn primary wide",
    },
    {
      name: "Enterprise Brand",
      price: "₹4,999",
      period: "/ month + 18% GST",
      description: "For high-volume manufacturers and nationwide supply distributors.",
      features: [
        "Everything in Growth Supplier",
        "Homepage Featured Showcase placement",
        "Pan-India buyer lead distribution",
        "Multi-city service branch tags",
        "Priority 24/7 dedicated account manager",
        "Automated GST invoice generation",
      ],
      popular: false,
      cta: "Contact Enterprise Sales",
      buttonClass: "btn dark wide",
    },
  ];

  return (
    <main>
      <div className="page-top">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <span>Pricing</span>
          </div>
          <h1>Transparent MSME Plans</h1>
          <p>
            Zero transaction cut on your goods deals. Transparent subscription tiers for high-intent buyer leads,
            top search ranking, and verified trust badges.
          </p>
        </div>
      </div>

      <div className="container" style={{ padding: "48px 0 80px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24 }}>
          {plans.map((p, idx) => (
            <div
              key={idx}
              className="surface"
              style={{
                padding: 32,
                borderRadius: 16,
                position: "relative",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                border: p.popular ? "2px solid var(--orange)" : "1px solid var(--line)",
                boxShadow: p.popular ? "0 18px 45px rgba(255,153,51,0.15)" : undefined,
              }}
            >
              {p.popular && (
                <span
                  style={{
                    position: "absolute",
                    top: -14,
                    left: "50%",
                    transform: "translateX(-50%)",
                    background: "var(--orange)",
                    color: "#152332",
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "4px 12px",
                    borderRadius: 999,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  Most Popular
                </span>
              )}

              <div>
                <h3 style={{ fontSize: 18, color: "var(--ink)", margin: 0 }}>{p.name}</h3>
                <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 16px", minHeight: 38 }}>
                  {p.description}
                </p>

                <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "18px 0 24px" }}>
                  <span style={{ fontSize: 36, fontWeight: 900, color: "var(--ink)", letterSpacing: "-0.04em" }}>
                    {p.price}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{p.period}</span>
                </div>

                <div style={{ borderTop: "1px solid var(--line)", paddingTop: 20 }}>
                  <p className="eyebrow" style={{ marginBottom: 12 }}>
                    What&apos;s Included:
                  </p>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
                    {p.features.map((feat, i) => (
                      <li key={i} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: "var(--text)" }}>
                        <span style={{ color: "var(--green)", display: "flex" }}>
                          <SvgIcon name="check" size="sm" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div style={{ marginTop: 32, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
                <Link href="/auth/login?redirect=/pricing">
                  <button className={p.buttonClass}>
                    {p.cta} <SvgIcon name="right" size="sm" />
                  </button>
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div style={{ textAlign: "center", marginTop: 44 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>
            <SvgIcon name="shield" size="sm" />
            <span>GST Invoicing Compliant</span>
          </div>
          <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 6, maxWidth: 540, marginInline: "auto" }}>
            All subscription plans support input tax credit (ITC) claims with your valid GSTIN on automated monthly tax invoices.
          </p>
        </div>
      </div>
    </main>
  );
}
