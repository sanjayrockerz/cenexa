"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AlertTriangle, Info, CheckCircle2, Calendar, Clock, ExternalLink, Check, RefreshCw } from "lucide-react";
import { getSystemAlerts, updateNotificationState, SystemAlert } from "@/lib/data/alerts";
import { PaymentFollowupsPanel } from "@/components/admin/notifications/followups-panel";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [total, setTotal] = useState(0);
  const [overdueCount, setOverdueCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean | null>(null);
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "INFO">("ALL");
  const [customerContextId, setCustomerContextId] = useState<string | undefined>();
  const dateRangeResult = (() => { try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; } catch (cause) { return { range: {}, error: cause instanceof Error ? cause.message : "Invalid date range." }; } })();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (dateRangeResult.error) throw new Error(dateRangeResult.error);
      const res = await getSystemAlerts({ division: divisionFilter, status: statusFilter, query: debouncedSearch, dateFrom: dateRangeResult.range.from, dateTo: dateRangeResult.range.to, page, limit: 20 });
      setAlerts(res.alerts);
      setTotal(res.total);
      setTotalPages(Math.max(1, Math.ceil(res.total / 20)));
      setOverdueCount(res.overdueCount);
      setUpcomingCount(res.upcomingDueCount);
      setSoundEnabled(res.notificationPrefs.soundAlarmEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const customerId = new URLSearchParams(window.location.search).get("customerId");
    setCustomerContextId(customerId || undefined);
  }, []);
  useEffect(() => { void loadData(); }, [divisionFilter, statusFilter, debouncedSearch, dateRangeResult.range.from, dateRangeResult.range.to, dateRangeResult.error, page]);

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

  const countValue = (count: number) => loading || error ? "—" : String(count);

  return (
    <AdminModulePage
      title="Notification center & alarms"
      description="Review available payment reminders, renewal alerts, and public inquiries."
      badge="SYSTEM / NOTIFICATIONS"
      primaryActionLabel="Refresh Alarms"
      onPrimaryAction={loadData}
      stats={[
        { label: "Alerts in view", value: countValue(total) },
        { label: "Overdue in view", value: countValue(overdueCount) },
        { label: "Upcoming in view", value: countValue(upcomingCount) },
        { label: "Sound preference", value: loading || error || soundEnabled === null ? "—" : soundEnabled ? "Enabled" : "Disabled" },
      ]}
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
            {error}
          </div>
        )}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-blue-900 text-xs">
          <span>Search and filters apply to the full generated alert set. Financial records remain unchanged when an alert is dismissed or actioned.</span>
        </div>
        <AdminFilterToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} searchPlaceholder="Search alert, customer, invoice or reference…" datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); setPage(1); }} onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); setPage(1); }} division={divisionFilter} onDivisionChange={(value) => { setDivisionFilter(value); setPage(1); }} status={statusFilter} statuses={[{ value: "OVERDUE", label: "Overdue" }, { value: "DUE_TODAY", label: "Due today" }, { value: "UPCOMING", label: "Upcoming" }, { value: "INFO", label: "Information" }]} onStatusChange={(value) => { setStatusFilter(value as typeof statusFilter); setPage(1); }} onClear={() => { setSearch(""); setDebouncedSearch(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivisionFilter("COMBINED"); setStatusFilter("ALL"); setPage(1); }} />

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
            <RefreshCw size={14} className="animate-spin text-[#124BFF]" />
            Loading live system alarms...
          </div>
        ) : error ? (
          <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
            Alerts could not be loaded. Try refreshing.
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
            <CheckCircle2 size={24} className="mx-auto text-emerald-500 mb-2" />
            <p className="font-bold text-slate-700">No alerts match the current view</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alt) => (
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
        {!loading && !error && total > 0 && <div className="flex items-center justify-between text-xs text-slate-600"><span>{total} matching alerts · Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>}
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
