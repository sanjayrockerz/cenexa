"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AlertTriangle, Info, CheckCircle2, Calendar, Clock, ExternalLink, Check, Volume2, RefreshCw } from "lucide-react";
import { getSystemAlerts, updateNotificationState, SystemAlert } from "@/lib/data/alerts";
import { PaymentFollowupsPanel } from "@/components/admin/notifications/followups-panel";

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overdueCount, setOverdueCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OVERDUE" | "DUE_TODAY" | "UPCOMING">("ALL");
  const [customerContextId, setCustomerContextId] = useState<string | undefined>();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSystemAlerts();
      setAlerts(res.alerts);
      setOverdueCount(res.overdueCount);
      setUpcomingCount(res.upcomingCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const customerId = new URLSearchParams(window.location.search).get("customerId");
    setCustomerContextId(customerId || undefined);
    loadData();
  }, []);

  const handleResolve = async (id: string) => {
    try {
      await updateNotificationState(id, "RESOLVED");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve alert.");
    }
  };

  const handleSnooze = async (id: string) => {
    try {
      await updateNotificationState(id, "SNOOZED");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to snooze alert.");
    }
  };

  const activeAlerts = alerts.filter((a) => {
    if (a.resolved) return false;
    if (divisionFilter !== "COMBINED" && a.businessDivision && a.businessDivision !== divisionFilter) {
      return false;
    }
    if (statusFilter !== "ALL" && a.stateTag !== statusFilter) {
      return false;
    }
    return true;
  });

  return (
    <AdminModulePage
      title="Notification center & alarms"
      description="Real-time invoice due date tracking, overdue payment alarms, renewal alerts, and public inquiries."
      badge="SYSTEM / NOTIFICATIONS"
      primaryActionLabel="Refresh Alarms"
      onPrimaryAction={loadData}
      stats={[
        { label: "Active Alarms", value: String(activeAlerts.length), change: overdueCount > 0 ? `${overdueCount} Overdue` : "All on schedule" },
        { label: "Overdue Invoices", value: String(overdueCount), change: overdueCount > 0 ? "Requires Phone Follow-up" : "Zero Overdue" },
        { label: "Due Soon", value: String(upcomingCount), change: "Upcoming Tranches" },
        { label: "Sound Chime", value: "Enabled" },
      ]}
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
            {error}
          </div>
        )}
        {/* Info banner per Section 9 */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-blue-900 text-xs">
          <span>
            <strong>Live Due Date & Payment Alert Engine:</strong> Alarms automatically calculate from persistent invoice and advance tranches. Alerts remain highlighted until balance is settled or marked actioned.
          </span>
          <span className="flex items-center gap-1 font-bold text-blue-700">
            <Volume2 size={14} /> Chime Active
          </span>
        </div>

        {/* Business Division & Status Filters (M2.6) */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
            {(["COMBINED", "WEB_DEV", "DIGITAL_MKT"] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setDivisionFilter(div)}
                className={`px-3 py-1 rounded-md ${divisionFilter === div ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                {div === "COMBINED" ? "Combined" : div === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
              </button>
            ))}
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
            {(["ALL", "OVERDUE", "DUE_TODAY", "UPCOMING"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md ${statusFilter === st ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                {st === "ALL" ? "All" : st === "OVERDUE" ? "Overdue" : st === "DUE_TODAY" ? "Due Today" : "Upcoming"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
            <RefreshCw size={14} className="animate-spin text-[#124BFF]" />
            Loading live system alarms...
          </div>
        ) : activeAlerts.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
            <CheckCircle2 size={24} className="mx-auto text-emerald-500 mb-2" />
            <p className="font-bold text-slate-700">No overdue payments or pending alarms</p>
            <p className="text-[11px] text-slate-400 mt-0.5">All customer invoices and advance instalments are up to date.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeAlerts.map((alt) => (
              <div
                key={alt.id}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                  alt.type === "OVERDUE"
                    ? "border-red-200 bg-red-50/40"
                    : alt.type === "UPCOMING_DUE"
                    ? "border-amber-200 bg-amber-50/40"
                    : alt.type === "INQUIRY"
                    ? "border-blue-200 bg-blue-50/40"
                    : "border-emerald-200 bg-emerald-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      alt.type === "OVERDUE"
                        ? "bg-red-100 text-red-600"
                        : alt.type === "UPCOMING_DUE"
                        ? "bg-amber-100 text-amber-700"
                        : alt.type === "INQUIRY"
                        ? "bg-blue-100 text-[#124BFF]"
                        : "bg-emerald-100 text-emerald-600"
                    }`}
                  >
                    {alt.type === "OVERDUE" && <AlertTriangle size={17} />}
                    {alt.type === "UPCOMING_DUE" && <Clock size={17} />}
                    {alt.type === "INQUIRY" && <Info size={17} />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-xs text-slate-900">{alt.title}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-mono">
                        {alt.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{alt.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Link
                    href={alt.link}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                  >
                    <span>View Record</span>
                    <ExternalLink size={12} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleSnooze(alt.id)}
                    className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolve(alt.id)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Check size={12} /> Actioned
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6">
        <PaymentFollowupsPanel
          alerts={customerContextId ? alerts.filter((alert) => alert.customerId === customerContextId) : alerts}
          customerId={customerContextId}
          onRefresh={loadData}
        />
      </div>
    </AdminModulePage>
  );
}
