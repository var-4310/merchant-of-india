"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  ShieldCheck,
  Check,
  X,
  Building,
  Users,
  AlertCircle,
  Clock,
  ExternalLink,
  History,
  FileCheck2,
  AlertTriangle,
  RefreshCw,
  Search,
} from "lucide-react";
import { AdminVerificationApplication, AdminAuditLog } from "@/data/adminStore";

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<"verifications" | "audit">("verifications");
  const [applications, setApplications] = useState<AdminVerificationApplication[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectionModalApp, setRejectionModalApp] = useState<AdminVerificationApplication | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "VERIFIED" | "REJECTED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      setLoading(true);
      try {
        const [verRes, logRes] = await Promise.all([
          fetch("/api/admin/verification"),
          fetch("/api/admin/verification?type=logs"),
        ]);
        const verData = await verRes.json();
        const logData = await logRes.json();

        if (!ignore) {
          if (verData.success) setApplications(verData.data);
          if (logData.success) setAuditLogs(logData.data);
        }
      } catch (err) {
        console.error("Failed to load admin data", err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadData();

    return () => {
      ignore = true;
    };
  }, []);

  async function refreshLogs() {
    setLogsLoading(true);
    try {
      const res = await fetch("/api/admin/verification?type=logs");
      const data = await res.json();
      if (data.success) {
        setAuditLogs(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLogsLoading(false);
    }
  }

  async function handleAction(id: string, action: "VERIFY" | "REJECT", rejectionReason?: string) {
    setProcessingId(id);
    try {
      const res = await fetch("/api/admin/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, rejectionReason }),
      });
      const data = await res.json();
      if (data.success) {
        setApplications((prev) =>
          prev.map((item) => (item.id === id ? data.data : item))
        );
        // Refresh audit logs
        await refreshLogs();

        if (action === "VERIFY") {
          setToastMessage({
            type: "success",
            text: `Approved & verified "${data.data.businessName}". Verified Supplier Badge granted!`,
          });
        } else {
          setToastMessage({
            type: "error",
            text: `Application for "${data.data.businessName}" marked as REJECTED with feedback.`,
          });
        }
        setTimeout(() => setToastMessage(null), 5000);
      } else {
        alert(data.error?.message || "Failed to process application");
      }
    } catch (err) {
      console.error(err);
      alert("Network error processing verification action");
    } finally {
      setProcessingId(null);
      setRejectionModalApp(null);
      setRejectionReasonText("");
    }
  }

  const filteredApplications = applications.filter((app) => {
    const matchesStatus = statusFilter === "ALL" || app.status === statusFilter;
    const matchesSearch =
      !searchQuery ||
      app.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.applicantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.gstin.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.pan.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.city.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg transition-all animate-bounce ${
            toastMessage.type === "success"
              ? "bg-emerald-900 border-emerald-700 text-white"
              : "bg-red-900 border-red-700 text-white"
          }`}
        >
          {toastMessage.type === "success" ? (
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-400" />
          )}
          <span className="text-sm font-semibold">{toastMessage.text}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 text-white/70 hover:text-white"
          >
            &times;
          </button>
        </div>
      )}

      {/* Admin Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-orange-600 uppercase tracking-wider bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
              Admin Moderation Center
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-medium">Pan-India B2B Directory Trust</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Merchant of India — Verification &amp; Trust Control
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Review seller KYC applications, validate GSTIN/PAN compliance, grant Verified Supplier Badges, and audit system activities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/suppliers" target="_blank">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-4 w-4" />
              Directory View
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              setLoading(true);
              const [verRes, logRes] = await Promise.all([
                fetch("/api/admin/verification"),
                fetch("/api/admin/verification?type=logs"),
              ]);
              const verData = await verRes.json();
              const logData = await logRes.json();
              if (verData.success) setApplications(verData.data);
              if (logData.success) setAuditLogs(logData.data);
              setLoading(false);
            }}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Admin Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="flex items-center gap-4 border-l-4 border-l-amber-500">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Pending Verifications</p>
            <p className="text-2xl font-bold text-slate-900">
              {applications.filter((a) => a.status === "PENDING").length}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 border-l-4 border-l-emerald-600">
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

        <Card className="flex items-center gap-4 border-l-4 border-l-red-500">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100 text-red-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Rejected / Incomplete</p>
            <p className="text-2xl font-bold text-slate-900">
              {applications.filter((a) => a.status === "REJECTED").length}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 border-l-4 border-l-blue-600">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Onboarded</p>
            <p className="text-2xl font-bold text-slate-900">{applications.length}</p>
          </div>
        </Card>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("verifications")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === "verifications"
              ? "border-[#ff9933] text-[#ff9933]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileCheck2 className="h-4 w-4" />
          Verification Queue ({applications.length})
        </button>

        <button
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === "audit"
              ? "border-[#ff9933] text-[#ff9933]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <History className="h-4 w-4" />
          System Activity &amp; Audit Logs ({auditLogs.length})
        </button>
      </div>

      {/* Tab 1: Verification Queue */}
      {activeTab === "verifications" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {(["ALL", "PENDING", "VERIFIED", "REJECTED"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === st
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st === "ALL" ? `All (${applications.length})` : `${st} (${applications.filter((a) => a.status === st).length})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search business, GST, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="h-6 w-6 animate-spin text-orange-500" />
              <span>Loading applications...</span>
            </div>
          ) : filteredApplications.length === 0 ? (
            <Card className="py-12 text-center text-slate-500">
              <AlertTriangle className="h-8 w-8 mx-auto text-amber-500 mb-2" />
              <p className="font-semibold text-slate-700">No applications found matching your criteria</p>
              <p className="text-xs text-slate-400 mt-1">Try switching tabs or resetting search filters.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredApplications.map((app) => {
                const isProcessing = processingId === app.id;

                return (
                  <Card key={app.id} className="p-5 transition-shadow hover:shadow-sm">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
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
                            {app.status === "VERIFIED" && <ShieldCheck className="h-3 w-3 inline mr-1 text-emerald-600" />}
                            {app.status}
                          </Badge>
                          <span className="text-xs text-slate-400 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                            {app.businessType}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600">
                          Applicant: <strong className="text-slate-800">{app.applicantName}</strong> &bull; Contact:{" "}
                          <span className="font-mono text-slate-700">{app.phone}</span>
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span>
                            GSTIN:{" "}
                            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold border border-slate-200">
                              {app.gstin}
                            </code>
                          </span>
                          <span>
                            PAN:{" "}
                            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold border border-slate-200">
                              {app.pan}
                            </code>
                          </span>
                          <span>
                            Location:{" "}
                            <strong className="text-slate-700">
                              {app.city}, {app.state}
                            </strong>
                          </span>
                          <span className="text-slate-400">
                            Submitted: {new Date(app.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>

                        {app.status === "VERIFIED" && app.verifiedAt && (
                          <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                            <span>
                              Verified Supplier Badge Active &bull; Verified on{" "}
                              {new Date(app.verifiedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                            </span>
                          </div>
                        )}

                        {app.status === "REJECTED" && app.rejectionReason && (
                          <div className="text-xs text-red-700 bg-red-50 p-2.5 rounded border border-red-200">
                            <span className="font-bold">Rejection Feedback: </span>
                            {app.rejectionReason}
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0">
                        {app.status === "PENDING" ? (
                          <>
                            <Button
                              size="sm"
                              variant="success"
                              disabled={isProcessing}
                              onClick={() => handleAction(app.id, "VERIFY")}
                              className="shadow-sm"
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Approve &amp; Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={isProcessing}
                              onClick={() => {
                                setRejectionModalApp(app);
                                setRejectionReasonText("");
                              }}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                          </>
                        ) : app.status === "REJECTED" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isProcessing}
                            onClick={() => handleAction(app.id, "VERIFY")}
                            className="text-xs"
                          >
                            <RefreshCw className="h-3.5 w-3.5 mr-1 text-slate-500" />
                            Re-verify &amp; Grant Badge
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isProcessing}
                            onClick={() => {
                              setRejectionModalApp(app);
                              setRejectionReasonText("");
                            }}
                            className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            Revoke Badge
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Audit Logs & Activity */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Compliance &amp; Operational Audit Trail</h2>
              <p className="text-xs text-slate-500">
                Immutable chronological log of seller verification approvals, rejections, and KYC lifecycle events.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={refreshLogs}
              className="gap-1.5"
              disabled={logsLoading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? "animate-spin" : ""}`} />
              Refresh Logs
            </Button>
          </div>

          <Card className="divide-y divide-slate-100 overflow-hidden p-0">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">No audit activity recorded yet.</div>
            ) : (
              auditLogs.map((log) => {
                const isApproval = log.action === "SELLER_VERIFY_APPROVED";
                const isRejection = log.action === "SELLER_VERIFY_REJECTED";
                const isSubmission = log.action === "SELLER_APPLICATION_SUBMITTED";

                return (
                  <div key={log.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/50">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                            isApproval
                              ? "bg-emerald-100 text-emerald-800"
                              : isRejection
                              ? "bg-red-100 text-red-800"
                              : isSubmission
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isApproval && <ShieldCheck className="h-3 w-3" />}
                          {isRejection && <X className="h-3 w-3" />}
                          {isSubmission && <Building className="h-3 w-3" />}
                          {log.action}
                        </span>

                        <span className="text-xs font-bold text-slate-900">{log.entityName}</span>
                        <span className="text-xs text-slate-400">&bull;</span>
                        <span className="text-xs font-mono text-slate-500">[{log.entityId}]</span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{log.details}</p>

                      <div className="flex items-center gap-3 text-xs text-slate-400 pt-1">
                        <span>Actor: <strong className="text-slate-600">{log.actor}</strong></span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-400 whitespace-nowrap text-left sm:text-right">
                      {new Date(log.timestamp).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </Card>
        </div>
      )}

      {/* Rejection / Revoke Modal */}
      {rejectionModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                Reject Verification Application
              </h3>
              <button
                onClick={() => setRejectionModalApp(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                &times;
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-slate-600">
                You are rejecting the verification application for{" "}
                <strong className="text-slate-800">{rejectionModalApp.businessName}</strong>.
              </p>
              <p className="text-xs text-slate-500">
                Please provide actionable feedback for the seller explaining why their documents or details were rejected:
              </p>

              <textarea
                rows={3}
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                placeholder="e.g. GSTIN certificate is blurred or PAN name does not match the registered legal business name."
                className="w-full p-2.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-red-500"
              />

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setRejectionReasonText("GSTIN registration certificate is illegible or missing seal.")
                  }
                  className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded"
                >
                  Illegible Certificate
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRejectionReasonText("Legal entity name does not match MCA / GSTN portal records.")
                  }
                  className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded"
                >
                  Name Mismatch
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRejectionReasonText("Address proof does not match state of GST registration.")
                  }
                  className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded"
                >
                  State Mismatch
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRejectionModalApp(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() =>
                  handleAction(
                    rejectionModalApp.id,
                    "REJECT",
                    rejectionReasonText || "Documentation mismatch or incomplete identity proof."
                  )
                }
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
