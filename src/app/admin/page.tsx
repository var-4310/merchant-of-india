"use client";

import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ShieldCheck, Check, X, Building, Users, AlertCircle } from "lucide-react";

interface VerificationItem {
  id: string;
  businessName: string;
  applicantName: string;
  phone: string;
  gstin: string;
  pan: string;
  businessType: string;
  city: string;
  state: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  submittedAt: string;
}

export default function AdminDashboardPage() {
  const [applications, setApplications] = useState<VerificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/verification");
        const data = await res.json();
        if (!ignore && data.success) {
          setApplications(data.data);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, []);

  async function handleAction(id: string, action: "VERIFY" | "REJECT") {
    try {
      const res = await fetch("/api/admin/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (data.success) {
        setApplications((prev) =>
          prev.map((item) => (item.id === id ? data.data : item))
        );
      }
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Admin Top Metrics */}
      <div className="space-y-1">
        <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
          Platform Administration
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Merchant of India — Verification &amp; Trust Control Center
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Manage seller business verification, GST/PAN compliance checks, and platform trust.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
            <Building className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Pending Verifications</p>
            <p className="text-2xl font-bold text-slate-900">
              {applications.filter((a) => a.status === "PENDING").length}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Verified MSME Suppliers</p>
            <p className="text-2xl font-bold text-slate-900">
              {applications.filter((a) => a.status === "VERIFIED").length}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Registered Businesses</p>
            <p className="text-2xl font-bold text-slate-900">{applications.length}</p>
          </div>
        </Card>
      </div>

      {/* Verification Moderation Queue */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-orange-600" />
          <span>Seller Verification Applications</span>
        </h2>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading applications...</div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => (
              <Card key={app.id} className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-slate-900">{app.businessName}</h3>
                    <Badge
                      variant={
                        app.status === "VERIFIED"
                          ? "verified"
                          : app.status === "REJECTED"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-600">
                    Contact: <strong className="text-slate-800">{app.applicantName}</strong> ({app.phone})
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span>GSTIN: <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold">{app.gstin}</code></span>
                    <span>PAN: <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold">{app.pan}</code></span>
                    <span>Location: {app.city}, {app.state}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0">
                  {app.status === "PENDING" ? (
                    <>
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => handleAction(app.id, "VERIFY")}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Approve &amp; Verify
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleAction(app.id, "REJECT")}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400">
                      Processed ({app.status})
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
