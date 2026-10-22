"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileText, MapPin, Send, CheckCircle2 } from "lucide-react";

interface RFQ {
  id: string;
  title: string;
  categoryName: string;
  description: string;
  quantity: number;
  unit: string;
  targetBudget?: number;
  deliveryCity: string;
  deliveryState: string;
  quotesCount: number;
  createdAt: string;
}

export default function BuyerLeadsPage() {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [activeRfqId, setActiveRfqId] = useState<string | null>(null);
  const [quoteAmount, setQuoteAmount] = useState("");
  const [terms, setTerms] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quoteSuccess, setQuoteSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/rfq")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setRfqs(d.data);
      });
  }, []);

  async function handleSendQuote(e: React.FormEvent, rfqId: string) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementId: rfqId,
          sellerBusinessName: "My Verified Supply Co.",
          quoteAmount: Number(quoteAmount),
          terms: terms || "Payment 50% advance, delivery within 7 working days.",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setQuoteSuccess(true);
        setTimeout(() => {
          setQuoteSuccess(false);
          setActiveRfqId(null);
          setQuoteAmount("");
          setTerms("");
        }, 1500);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Live Buyer Requirements &amp; Leads
          </h1>
          <p className="text-xs text-slate-500">
            Real-time procurement opportunities posted by verified Indian buyers
          </p>
        </div>
        <Link href="/rfq/post">
          <Button variant="primary" size="md">
            <FileText className="h-4 w-4 mr-2" />
            Post New Requirement
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {rfqs.map((rfq) => (
          <Card key={rfq.id} hoverEffect className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <Badge variant="product">{rfq.categoryName}</Badge>
              <span className="text-[11px] text-slate-400">
                {new Date(rfq.createdAt).toLocaleDateString("en-IN")}
              </span>
            </div>

            <div>
              <h3 className="font-bold text-base text-slate-900">{rfq.title}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{rfq.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/70">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Quantity</span>
                <span className="font-semibold text-slate-800">
                  {rfq.quantity} {rfq.unit}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Destination</span>
                <span className="font-semibold text-slate-800 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-orange-600" />
                  {rfq.deliveryCity}, {rfq.deliveryState}
                </span>
              </div>
            </div>

            {activeRfqId === rfq.id ? (
              <form onSubmit={(e) => handleSendQuote(e, rfq.id)} className="space-y-3 pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Your Total Bid Amount in ₹ (Excl. 18% GST)
                  </label>
                  <Input
                    required
                    type="number"
                    placeholder="e.g. 275000"
                    value={quoteAmount}
                    onChange={(e) => setQuoteAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Commercial Terms &amp; Dispatch</label>
                  <textarea
                    rows={2}
                    className="w-full text-xs p-2 border rounded-lg border-slate-300 outline-none"
                    placeholder="Delivery timeline, payment terms, quality certifications..."
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                  />
                </div>
                {quoteSuccess ? (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Quotation submitted successfully!</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button type="submit" size="sm" variant="success" isLoading={submitting}>
                      <Send className="h-3.5 w-3.5 mr-1" />
                      Submit Quote
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setActiveRfqId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </form>
            ) : (
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500 font-medium">
                  {rfq.quotesCount} seller {rfq.quotesCount === 1 ? "quote" : "quotes"} submitted
                </span>
                <Button size="sm" variant="primary" onClick={() => setActiveRfqId(rfq.id)}>
                  Send Quotation
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
