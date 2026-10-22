"use client";

import React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Check, Zap, Sparkles, ShieldCheck } from "lucide-react";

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
      buttonVariant: "outline" as const,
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
      buttonVariant: "primary" as const,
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
      buttonVariant: "secondary" as const,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <Badge variant="verified">
          <Sparkles className="h-3.5 w-3.5 mr-1" />
          Transparent MSME Plans
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Grow Your Business Across India
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Zero transaction cut on your goods deals. Transparent subscription tiers for high-intent buyer leads,
          top search ranking, and verified trust badges.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {plans.map((p, idx) => (
          <Card
            key={idx}
            className={`flex flex-col justify-between p-8 relative ${
              p.popular ? "border-2 border-orange-500 shadow-xl" : "border-slate-200"
            }`}
          >
            {p.popular && (
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-orange-600 text-white text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow">
                Most Popular
              </span>
            )}

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-1 min-h-[32px]">{p.description}</p>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black text-slate-900">{p.price}</span>
                <span className="text-xs text-slate-500">{p.period}</span>
              </div>

              <div className="border-t border-slate-100 pt-6 space-y-3">
                <p className="text-xs font-semibold uppercase text-slate-700 tracking-wider">
                  What&apos;s Included:
                </p>
                <ul className="space-y-2.5 text-xs text-slate-600">
                  {p.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8 mt-6 border-t border-slate-100">
              <Link href="/auth/login?redirect=/pricing">
                <Button size="lg" variant={p.buttonVariant} className="w-full font-semibold">
                  {p.popular && <Zap className="h-4 w-4 mr-1.5 fill-current" />}
                  {p.cta}
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <div className="mx-auto max-w-2xl text-center space-y-2 pt-4">
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>GST Invoicing Compliant</span>
        </div>
        <p className="text-xs text-slate-500">
          All subscription plans support input tax credit (ITC) claims with your valid GSTIN on automated monthly tax invoices.
        </p>
      </div>
    </div>
  );
}
