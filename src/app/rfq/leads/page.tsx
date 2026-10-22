"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileText, MapPin, Send, CheckCircle2, Calculator, IndianRupee } from "lucide-react";
import { SvgIcon } from "@/components/preview/SvgIcon";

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

type ToastState = { message: string; tone: "success" | "error" } | null;

/**
 * [F-003] Buyer-readable feedback for failed quotation submissions, reusing the
 * toast pattern (preview.css `.toast-wrap` / `.toast`) proven on /buyer/quotes
 * for accept/reject failures, so HTTP failures no longer disappear silently.
 */
function describeBidError(code?: string, serverMessage?: string): string {
  switch (code) {
    case "DUPLICATE_QUOTATION":
      return "A pending quotation from your business already exists for this requirement.";
    case "RFQ_NOT_ACTIVE":
      return "This requirement has closed and is no longer accepting new quotations.";
    case "VALIDATION_ERROR":
      return serverMessage || "Missing bid details — check the amount and terms, then submit again.";
    case "NOT_FOUND":
      return "This buyer requirement is no longer available.";
    case "SERVER_ERROR":
      return "The server could not register your quotation. Please retry shortly.";
    default:
      return serverMessage || "Could not submit the quotation. Please try again.";
  }
}

export default function BuyerLeadsPage() {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [activeRfqId, setActiveRfqId] = useState<string | null>(null);
  const [quoteAmount, setQuoteAmount] = useState("");
  const [gstRate, setGstRate] = useState<number>(18);
  const [terms, setTerms] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quoteSuccess, setQuoteSuccess] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/rfq")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setRfqs(d.data);
      });
  }, []);

  // Toast lifecycle identical to /buyer/quotes so both dashboards behave alike.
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

  // Compute live GST calculation
  const baseNum = Number(quoteAmount) || 0;
  const gstNum = (baseNum * gstRate) / 100;
  const totalNum = baseNum + gstNum;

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
          gstRate: gstRate,
          terms: terms || "Payment 50% advance, delivery within 7 working days.",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setQuoteSuccess(true);
        // Refresh RFQs to reflect new quotesCount
        fetch("/api/rfq")
          .then((r) => r.json())
          .then((d) => {
            if (d.success) setRfqs(d.data);
          });
        setTimeout(() => {
          setQuoteSuccess(false);
          setActiveRfqId(null);
          setQuoteAmount("");
          setTerms("");
        }, 1500);
      } else {
        // [F-003] Surface rejected/failed submissions (409/400/server errors)
        // instead of failing silently, mirroring /buyer/quotes error toasts.
        showToast(describeBidError(data?.error?.code, data?.error?.message), "error");
      }
    } catch {
      showToast("Network error while submitting the quotation.", "error");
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

            {rfq.targetBudget ? (
              <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-amber-50/70 border border-amber-200/60 px-3 py-1.5 rounded-md">
                <IndianRupee className="h-3.5 w-3.5 text-amber-700" />
                <span className="font-medium text-amber-900">
                  Target Budget: ₹{rfq.targetBudget.toLocaleString("en-IN")}
                </span>
              </div>
            ) : null}

            {activeRfqId === rfq.id ? (
              <form onSubmit={(e) => handleSendQuote(e, rfq.id)} className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Base Bid Amount in ₹ *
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
                    <label className="text-xs font-semibold text-slate-700">
                      GST Rate Applicable
                    </label>
                    <select
                      value={gstRate}
                      onChange={(e) => setGstRate(Number(e.target.value))}
                      className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 shadow-sm outline-none focus:border-orange-500"
                    >
                      <option value={0}>0% (Exempted)</option>
                      <option value={5}>5% (Concessional)</option>
                      <option value={12}>12% (Standard)</option>
                      <option value={18}>18% (Standard B2B)</option>
                      <option value={28}>28% (Luxury / Specific)</option>
                    </select>
                  </div>
                </div>

                {/* GST Math Breakdown Card */}
                {baseNum > 0 && (
                  <div className="rounded-lg bg-orange-50/60 border border-orange-200/80 p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 text-orange-800 font-semibold mb-1">
                      <Calculator className="h-3.5 w-3.5" />
                      <span>GST Calculation Summary</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Base Quotation:</span>
                      <span className="font-medium text-slate-900">₹{baseNum.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Applicable GST ({gstRate}%):</span>
                      <span className="font-medium text-slate-900">+₹{gstNum.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-orange-950 font-bold border-t border-orange-200/70 pt-1">
                      <span>Total Invoice Amount:</span>
                      <span className="text-sm text-orange-700">₹{totalNum.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Commercial Terms &amp; Dispatch</label>
                  <textarea
                    rows={2}
                    className="w-full text-xs p-2 border rounded-lg border-slate-300 outline-none focus:border-orange-500"
                    placeholder="Delivery timeline, payment terms (e.g. 50% advance), quality certifications..."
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

      {toast ? (
        <div className="toast-wrap" role="status">
          <div className="toast">
            <SvgIcon name={toast.tone === "success" ? "verified" : "alert"} size="sm" />
            <span style={toast.tone === "error" ? { color: "#ffd3d3" } : undefined}>{toast.message}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
