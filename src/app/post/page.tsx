"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";

function PostRequirementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const itemParam = searchParams.get("item") || "";
  const supplierParam = searchParams.get("supplier") || "";

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    product: itemParam || "",
    category: "Textiles",
    quantity: "500",
    unit: "Pieces",
    targetBudget: "50000",
    city: "New Delhi",
    pincode: "110020",
    state: "Delhi",
    notes: supplierParam ? `RFQ addressed to preferred supplier: ${supplierParam}` : "",
  });

  useEffect(() => {
    if (itemParam && !formData.product) {
      setFormData((prev) => ({ ...prev, product: itemParam }));
    }
    if (supplierParam && !formData.notes.includes(supplierParam)) {
      setFormData((prev) => ({
        ...prev,
        notes: prev.notes ? `${prev.notes}\nPreferred Supplier: ${supplierParam}` : `Preferred Supplier: ${supplierParam}`,
      }));
    }
  }, [itemParam, supplierParam]);

  const steps = ["Requirement", "Quantity & Budget", "Delivery", "Review"];

  async function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (step < 4) {
      setStep(step + 1);
    } else {
      setIsSubmitting(true);
      setError(null);

      // Determine category slug & name mapping
      const categoryMap: Record<string, { slug: string; name: string }> = {
        Textiles: { slug: "textiles-fabrics-apparel", name: "Textiles, Fabrics & Apparel" },
        Machinery: { slug: "industrial-machinery-tools", name: "Industrial Machinery & Tools" },
        Electronics: { slug: "electrical-electronics", name: "Electrical & Electronics" },
        Furniture: { slug: "commercial-furniture", name: "Commercial Furniture" },
        Agriculture: { slug: "agriculture-grains", name: "Agriculture & Grains" },
        "Professional Services": { slug: "commercial-industrial-services", name: "Commercial & Industrial Services" },
      };

      const mappedCat = categoryMap[formData.category] || {
        slug: formData.category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: formData.category,
      };

      try {
        const payload = {
          title: formData.product || "Commercial Procurement Requirement",
          categorySlug: mappedCat.slug,
          categoryName: mappedCat.name,
          description:
            formData.notes.trim() ||
            `Procurement requirement for ${formData.quantity} ${formData.unit} of ${formData.product || "goods"}. Delivery required at ${formData.city}, ${formData.state} (${formData.pincode}).`,
          quantity: Number(formData.quantity) || 1,
          unit: formData.unit,
          targetBudget: formData.targetBudget ? Number(formData.targetBudget) : undefined,
          deliveryPincode: formData.pincode || "110001",
          deliveryCity: formData.city || "New Delhi",
          deliveryState: formData.state || "Delhi",
        };

        const res = await fetch("/api/rfq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to post requirement");
        }

        router.push("/rfq/leads");
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to post requirement. Please try again.");
      } finally {
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="wizard-shell">
      <div className="wizard">
        <div className="wizard-intro">
          <h1>Tell the market what you need</h1>
          <p>Post a buying requirement in four easy steps and receive verified quotations.</p>
        </div>

        {/* Progress Stepper */}
        <div className="progress-steps">
          {steps.map((label, idx) => {
            const stepNum = idx + 1;
            const isComplete = step > stepNum;
            const isActive = step === stepNum;
            return (
              <div
                key={label}
                className={`progress-step ${isActive ? "active" : ""} ${
                  isComplete ? "complete" : ""
                }`}
              >
                <span>{isComplete ? <SvgIcon name="check" size="sm" /> : stepNum}</span>
                {label}
              </div>
            );
          })}
        </div>

        {/* Wizard Card Body */}
        <div className="wizard-card">
          <form onSubmit={handleNext}>
            {step === 1 && (
              <div className="form-grid">
                <div className="field full">
                  <label>What product or service do you need? *</label>
                  <input
                    required
                    placeholder="e.g. Plain 180 GSM cotton t-shirts"
                    value={formData.product}
                    onChange={(e) => setFormData({ ...formData, product: e.target.value })}
                  />
                  <small>Be specific so relevant suppliers can respond accurately.</small>
                </div>

                <div className="field full">
                  <label>Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    <option value="Textiles">Textiles &amp; Fabrics</option>
                    <option value="Machinery">Industrial Machinery &amp; Tools</option>
                    <option value="Electronics">Electrical &amp; Electronics</option>
                    <option value="Furniture">Commercial Furniture</option>
                    <option value="Agriculture">Agriculture &amp; Grains</option>
                    <option value="Professional Services">Commercial &amp; Professional Services</option>
                  </select>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="form-grid">
                <div className="field">
                  <label>Estimated Quantity *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Unit of Measurement *</label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  >
                    <option value="Pieces">Pieces / Units</option>
                    <option value="Kilograms">Kilograms (kg)</option>
                    <option value="Metric Tons">Metric Tons</option>
                    <option value="Meters">Meters</option>
                    <option value="Hours">Hours (for Services)</option>
                  </select>
                </div>

                <div className="field full">
                  <label>Target Budget in ₹ (Optional)</label>
                  <input
                    type="number"
                    placeholder="e.g. 75000"
                    value={formData.targetBudget}
                    onChange={(e) => setFormData({ ...formData, targetBudget: e.target.value })}
                  />
                  <small>Helps suppliers offer competitive volume quotations.</small>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="form-grid">
                <div className="field">
                  <label>Delivery City *</label>
                  <input
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Delivery Pincode *</label>
                  <input
                    required
                    maxLength={6}
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  />
                </div>

                <div className="field full">
                  <label>Additional Notes or Specifications</label>
                  <textarea
                    rows={3}
                    placeholder="Mention custom colors, testing standards, delivery timeframe..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="review-grid">
                <div>
                  <label>Required Item</label>
                  <strong>{formData.product || "Plain Cotton T-Shirts"}</strong>
                </div>
                <div>
                  <label>Category</label>
                  <strong>{formData.category}</strong>
                </div>
                <div>
                  <label>Quantity</label>
                  <strong>
                    {formData.quantity} {formData.unit}
                  </strong>
                </div>
                <div>
                  <label>Destination</label>
                  <strong>
                    {formData.city}, {formData.pincode}
                  </strong>
                </div>
              </div>
            )}

            {error && (
              <div style={{ marginTop: 16, padding: "10px 14px", borderRadius: 8, background: "#fef2f2", color: "#b91c1c", fontSize: 13, border: "1px solid #fecaca" }}>
                {error}
              </div>
            )}

            <div className="wizard-actions">
              {step > 1 ? (
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setStep(step - 1)}
                  disabled={isSubmitting}
                >
                  Back
                </button>
              ) : (
                <Link href="/">
                  <button type="button" className="btn ghost" disabled={isSubmitting}>
                    Cancel
                  </button>
                </Link>
              )}

              <button type="submit" className="btn primary" disabled={isSubmitting}>
                {isSubmitting ? (
                  "Submitting RFQ..."
                ) : (
                  <>
                    {step === 4 ? "Submit Requirement" : "Continue"} <SvgIcon name="right" size="sm" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function PostRequirementPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "80px 0", textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
          Loading RFQ Wizard...
        </div>
      }
    >
      <PostRequirementContent />
    </Suspense>
  );
}
