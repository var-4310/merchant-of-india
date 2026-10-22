"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { ShieldCheck, PhoneCall, ArrowRight, CheckCircle2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"PHONE" | "OTP" | "SUCCESS">("PHONE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testOtp, setTestOtp] = useState<string | null>(null);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to send OTP");
      }

      if (data.data?.testOtp) {
        setTestOtp(data.data.testOtp);
      }
      setStep("OTP");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error sending OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber, otp, fullName }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Invalid OTP code");
      }

      setStep("SUCCESS");
      setTimeout(() => {
        router.push("/");
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md shadow-lg border-slate-200">
        <div className="text-center space-y-2 mb-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
            <PhoneCall className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {step === "PHONE" && "Sign In / Register"}
            {step === "OTP" && "Enter Verification Code"}
            {step === "SUCCESS" && "Welcome to Merchant of India"}
          </h1>
          <p className="text-xs text-slate-500">
            {step === "PHONE" && "Enter your 10-digit Indian mobile number to receive an instant OTP"}
            {step === "OTP" && `We sent a 6-digit code to +91-${phoneNumber.slice(-10)}`}
            {step === "SUCCESS" && "Redirecting to your dashboard..."}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {error}
          </div>
        )}

        {testOtp && step === "OTP" && (
          <div className="mb-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200">
            <strong>Development Mock OTP:</strong> {testOtp}
          </div>
        )}

        {step === "PHONE" && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <Input
              label="Full Name (Optional for existing users)"
              placeholder="e.g. Rajesh Kumar"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Mobile Number</label>
              <div className="flex rounded-lg border border-slate-300 bg-white shadow-sm focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500">
                <span className="inline-flex items-center px-3 text-sm font-medium text-slate-500 border-r border-slate-200 bg-slate-50 rounded-l-lg">
                  +91
                </span>
                <input
                  type="tel"
                  maxLength={10}
                  required
                  placeholder="9876543210"
                  className="w-full px-3 py-2 text-sm text-slate-900 outline-none rounded-r-lg"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
                />
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
              <span>Send OTP</span>
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>

            <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Your phone number is securely encrypted and never publicly exposed</span>
            </div>
          </form>
        )}

        {step === "OTP" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <Input
              label="6-Digit OTP"
              type="text"
              maxLength={6}
              required
              placeholder="123456"
              className="text-center tracking-widest text-lg font-bold"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />

            <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
              Verify &amp; Continue
            </Button>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
              <button
                type="button"
                className="text-orange-600 hover:underline"
                onClick={() => setStep("PHONE")}
              >
                Change mobile number
              </button>
              <button
                type="button"
                className="text-slate-600 hover:underline"
                onClick={handleSendOtp}
              >
                Resend OTP
              </button>
            </div>
          </form>
        )}

        {step === "SUCCESS" && (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 animate-bounce" />
            <p className="text-sm font-medium text-slate-800">Phone Verified Successfully!</p>
          </div>
        )}
      </Card>
    </div>
  );
}
