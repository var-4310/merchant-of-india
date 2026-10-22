"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";

export default function PostRequirementPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    product: "",
    category: "Textiles",
    quantity: "500",
    unit: "Pieces",
    targetBudget: "50000",
    city: "New Delhi",
    pincode: "110020",
    state: "Delhi",
    notes: "",
  });

  const steps = ["Requirement", "Quantity & Budget", "Delivery", "Review"];

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (step < 4) {
      setStep(step + 1);
    } else {
      router.push("/rfq/leads");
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

            <div className="wizard-actions">
              {step > 1 ? (
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setStep(step - 1)}
                >
                  Back
                </button>
              ) : (
                <Link href="/">
                  <button type="button" className="btn ghost">
                    Cancel
                  </button>
                </Link>
              )}

              <button type="submit" className="btn primary">
                {step === 4 ? "Submit Requirement" : "Continue"} <SvgIcon name="right" size="sm" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
