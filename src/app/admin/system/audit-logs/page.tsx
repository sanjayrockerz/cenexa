"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { getAuditLogPage, getAuditLogsForExport, type AuditListOptions, type AuditListRow } from "@/lib/data/audit";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { displayLabel } from "@/lib/admin-controls/display-labels";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";

const categories = ["AUTH", "MFA", "CUSTOMER", "SERVICE", "PROJECT", "WORKER", "SECURITY", "INVOICE", "ADVANCE_ORDER", "EMI_PLAN", "PAYMENT", "REFUND", "EXPENSE", "LEAD", "EVENT", "FINANCE", "REFERRAL", "WEBSITE", "SETTINGS", "NOTIFICATION", "RECRUITMENT", "AGREEMENT", "BILLING_OCCURRENCE"] as const;

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditListRow[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState<NonNullable<AuditListOptions["entityType"]>>("ALL");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const loadData = async () => {
    const request = ++requestId.current;
    if (dateRange.error) { setError(dateRange.error); setLoading(false); return; }
    if (query !== debouncedQuery) { setLoading(true); return; }
    setLoading(true);
    try {
      const result = await getAuditLogPage({ query: debouncedQuery, entityType: category, dateFrom: dateRange.range.from, dateTo: dateRange.range.to, page, limit: 20 });
      if (request !== requestId.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setLogs(result.logs); setTotal(result.total); setTotalPages(result.totalPages); setError("");
    } catch (error) { if (request === requestId.current) setError(error instanceof Error ? error.message : "Unable to load audit events."); }
    finally { if (request === requestId.current) setLoading(false); }
  };
  useAdminRefresh(loadData);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedQuery(query), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => { void loadData(); return () => { requestId.current += 1; }; }, [query, debouncedQuery, category, dateRange, page]);
  const searchPending = query !== debouncedQuery;
  const visibleLogs = loading || error || searchPending ? [] : logs;
  const exportLogs = (format: ReportFormat) => { void (async () => {
    if (dateRange.error) { setError(dateRange.error); return; }
    try {
      const rows = await getAuditLogsForExport({ query, entityType: category, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
      await downloadReport("cenexa-audit-events.csv", [["Timestamp (India)", "Category", "Action", "Actor"], ...rows.map((row) => [new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium" }).format(new Date(row.createdAt)), displayLabel(row.entityType), displayLabel(row.action), row.actorEmail])], format);
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to export audit events."); }
  })(); };

  return <AdminModulePage title="Audit logs" description="Review recorded administrative and business actions." badge="SYSTEM / AUDIT TRAIL" stats={[{ label: "Matching events", value: loading || error || searchPending ? "—" : String(total), change: "Across all pages" }]}>
    <div className="space-y-4">
      <AdminFilterToolbar search={query} onSearchChange={(value) => { if (value !== query) { requestId.current += 1; setLoading(true); } setQuery(value); setPage(1); }} searchPlaceholder="Search action, category or actor…"
        datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo}
        onDateFromChange={(value) => { setDateFrom(value); setPage(1); }} onDateToChange={(value) => { setDateTo(value); setPage(1); }}
        status={category} statusLabel="Category" allStatusesLabel="All Categories" statuses={categories.map((value) => ({ value, label: displayLabel(value) }))} onStatusChange={(value) => { setCategory(value as typeof category); setPage(1); }}
        onClear={() => { setQuery(""); setCategory("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setPage(1); }} onExport={exportLogs} />
      <p className="text-xs text-slate-500">Dates and timestamps use India time. The category selector filters the affected record type.</p>
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-xs"><thead className="border-b border-slate-200 bg-slate-50 text-slate-500"><tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Performed by</th></tr></thead><tbody className="divide-y divide-slate-100">
        {visibleLogs.length === 0 ? <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">{loading || searchPending ? "Loading audit events…" : error ? "Audit events could not be loaded." : "No audit events match the current filters."}</td></tr> : visibleLogs.map((log) => <tr key={log.id}><td className="whitespace-nowrap px-4 py-3 text-slate-600">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(log.createdAt))}</td><td className="px-4 py-3">{displayLabel(log.entityType)}</td><td className="px-4 py-3 font-semibold text-slate-800">{displayLabel(log.action)}</td><td className="px-4 py-3 text-slate-600">{log.actorEmail}</td></tr>)}
      </tbody></table></div>
      <div className="flex items-center justify-between text-xs text-slate-600"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading || searchPending} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || loading || searchPending} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>
    </div>
  </AdminModulePage>;
}
