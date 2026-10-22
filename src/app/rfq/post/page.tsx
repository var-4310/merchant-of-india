"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { FileText, CheckCircle2, ShieldCheck } from "lucide-react";

export default function PostRfqPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("Pieces");
  const [targetBudget, setTargetBudget] = useState("");
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryState] = useState("Delhi");
  const [categoryName, setCategoryName] = useState("Industrial Machinery & Tools");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/rfq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          quantity: Number(quantity),
          unit,
          targetBudget: targetBudget ? Number(targetBudget) : undefined,
          deliveryPincode,
          deliveryCity,
          deliveryState,
          categoryName,
          categorySlug: "industrial-machinery-tools",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to post RFQ");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/rfq/leads");
      }, 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error posting RFQ");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Card className="p-8 space-y-4">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600 animate-bounce" />
          <h1 className="text-2xl font-bold text-slate-900">Requirement Posted Successfully!</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your RFQ has been distributed to verified suppliers in your category. You will receive
            quotations directly on your dashboard and via SMS.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 uppercase tracking-wide">
          <FileText className="h-4 w-4" />
          <span>Post Buy Requirement (RFQ)</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Tell Verified Suppliers What You Need
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Receive multiple competitive quotations directly from Indian manufacturers, wholesalers, and certified service providers.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <Input
              label="Requirement Title *"
              required
              placeholder="e.g. Need 5,000 meters 4-core Copper Armoured Industrial Cables"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Category *
              </label>
              <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-orange-500"
              >
                <option value="Industrial Machinery & Tools">Industrial Machinery &amp; Tools</option>
                <option value="Electrical & Electronics">Electrical &amp; Electronics</option>
                <option value="Commercial & Industrial Services">Commercial &amp; Industrial Services</option>
                <option value="Textiles, Fabrics & Apparel">Textiles, Fabrics &amp; Apparel</option>
                <option value="Chemicals & Plastics">Chemicals &amp; Plastics</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Detailed Specifications &amp; Requirements *
              </label>
              <textarea
                required
                rows={4}
                placeholder="Include technical specs, dimensions, material grades, certification requirements, or preferred delivery schedules..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 shadow-sm outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Quantity Needed *"
                type="number"
                min={1}
                required
                placeholder="e.g. 500"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Unit *</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-orange-500"
                >
                  <option value="Pieces">Pieces / Units</option>
                  <option value="Kilograms">Kilograms (kg)</option>
                  <option value="Metric Tons">Metric Tons</option>
                  <option value="Meters">Meters</option>
                  <option value="Boxes">Boxes / Cartons</option>
                  <option value="Hours">Hours (for Services)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Target Budget in ₹ (Optional)"
                type="number"
                placeholder="e.g. 150000"
                value={targetBudget}
                onChange={(e) => setTargetBudget(e.target.value)}
              />
              <Input
                label="Delivery Pincode *"
                required
                maxLength={6}
                placeholder="e.g. 110020"
                value={deliveryPincode}
                onChange={(e) => setDeliveryPincode(e.target.value)}
              />
              <Input
                label="City *"
                required
                placeholder="e.g. New Delhi"
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Zero brokerage or commission on your deal</span>
            </div>

            <Button type="submit" size="lg" variant="primary" isLoading={loading}>
              Submit Requirement
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
