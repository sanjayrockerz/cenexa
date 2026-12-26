"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { getSystemAlerts, updateNotificationState, SystemAlert } from "@/lib/data/alerts";
import { PaymentFollowupsPanel } from "@/components/admin/notifications/followups-panel";
import { Search, SlidersHorizontal, AlertTriangle, Clock3, Info, Check, ChevronDown, RefreshCw } from "lucide-react";

const categoryOptions: { value: SystemAlert["category"] | "ALL"; label: string }[] = [
  { value: "ALL", label: "All types" },
  { value: "OVERDUE_INVOICE", label: "Invoice" },
  { value: "ADVANCE_TRANCHE", label: "Advance order" },
  { value: "EMI_INSTALMENT", label: "EMI record" },
  { value: "AGREEMENT_RENEWAL", label: "Service renewal" },
  { value: "RECURRING_EXPENSE", label: "Recurring expense" },
  { value: "REFERRAL_PAYABLE", label: "Referral" },
  { value: "CUSTOMER_FOLLOWUP", label: "Follow-up" },
  { value: "LEAD_FOLLOWUP", label: "Lead follow-up" },
  { value: "NEW_APPLICATION", label: "Internship application" },
];

function dueDateLabel(alert: SystemAlert): string {
  if (!alert.dueDate) return alert.stateTag === "INFO" ? "Informational" : "Pending date";
  if (alert.stateTag === "INFO") return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(new Date(`${alert.dueDate}T12:00:00+05:30`));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const dayOffset = Math.round((Date.parse(`${alert.dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (dayOffset < 0) return `${Math.abs(dayOffset)} ${Math.abs(dayOffset) === 1 ? "day" : "days"} overdue`;
  if (dayOffset === 0) return "Due today";
  if (dayOffset === 1) return "Due tomorrow";
  return `Due in ${dayOffset} days`;
}

function categoryLabel(category: SystemAlert["category"]): string {
  return categoryOptions.find((option) => option.value === category)?.label || "Reminder";
}

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [total, setTotal] = useState(0);
  const [overdueCount, setOverdueCount] = useState(0);
  const [dueTodayCount, setDueTodayCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | SystemAlert["stateTag"]>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<SystemAlert["category"] | "ALL">("ALL");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [customerContextId, setCustomerContextId] = useState<string>();
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getSystemAlerts({
        division: divisionFilter,
        status: statusFilter,
        category: categoryFilter,
        query: debouncedSearch,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 20,
      });
      setAlerts(result.alerts);
      setTotal(result.total);
      setTotalPages(Math.max(1, Math.ceil(result.total / 20)));
      setOverdueCount(result.overdueCount);
      setDueTodayCount(result.dueTodayCount);
      setUpcomingCount(result.upcomingCount);
    } catch {
      setError("Reminders could not be loaded. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, [divisionFilter, statusFilter, categoryFilter, debouncedSearch, dateFrom, dateTo, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    setCustomerContextId(new URLSearchParams(window.location.search).get("customerId") || undefined);
  }, []);
  useEffect(() => { void loadData(); }, [loadData]);

  const setQuickFilter = (status: "ALL" | SystemAlert["stateTag"]) => {
    setStatusFilter(status);
    setPage(1);
  };
  const acknowledge = async (id: string) => {
    try { await updateNotificationState(id, "ACKNOWLEDGED"); await loadData(); }
    catch { setError("The reminder could not be updated. It remains active. Please try again."); }
  };
  const snooze = async (id: string) => {
    try { await updateNotificationState(id, "SNOOZED"); await loadData(); }
    catch { setError("The reminder could not be snoozed. It remains visible and active. Please try again."); }
  };

  return (
    <AdminModulePage title="Notifications" description="Track upcoming payments, renewals and follow-ups." badge="SYSTEM / NOTIFICATIONS" primaryActionLabel="Refresh" onPrimaryAction={loadData}>
      <div className="space-y-4">
        <section aria-label="Reminder summary" className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2.5 sm:px-4"><p className="text-xs text-rose-700">Overdue</p><p className="mt-0.5 text-xl font-bold text-rose-700">{loading ? "—" : overdueCount}</p></div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2.5 sm:px-4"><p className="text-xs text-amber-800">Due today</p><p className="mt-0.5 text-xl font-bold text-amber-800">{loading ? "—" : dueTodayCount}</p></div>
          <div className="rounded-xl border border-blue-100 bg-blue-50/80 px-3 py-2.5 sm:px-4"><p className="text-xs text-blue-700">Upcoming</p><p className="mt-0.5 text-xl font-bold text-blue-700">{loading ? "—" : upcomingCount}</p></div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "OVERDUE", "DUE_TODAY", "UPCOMING"] as const).map((status) => {
            const label = status === "ALL" ? "All" : status === "DUE_TODAY" ? "Due today" : status === "UPCOMING" ? "Upcoming" : "Overdue";
            const selected = statusFilter === status;
            return <button key={status} type="button" onClick={() => setQuickFilter(status)} aria-pressed={selected} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selected ? "bg-[#124BFF] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>;
          })}
          <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><SlidersHorizontal size={14} /> Filters <ChevronDown size={13} className={filtersOpen ? "rotate-180" : ""} /></button>
        </div>

        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search customer, invoice, project, reference or title" aria-label="Search notifications" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100" />
        </div>

        {filtersOpen && <section aria-label="Additional notification filters" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-slate-600">Category<select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value as typeof categoryFilter); setPage(1); }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800">{categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-600">Business division<select value={divisionFilter} onChange={(event) => { setDivisionFilter(event.target.value as typeof divisionFilter); setPage(1); }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800"><option value="COMBINED">All divisions</option><option value="WEB_DEV">Website Development</option><option value="DIGITAL_MKT">Digital Marketing</option></select></label>
          <label className="text-xs font-medium text-slate-600">From date<input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800" /></label>
          <label className="text-xs font-medium text-slate-600">To date<input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800" /></label>
        </section>}

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {loading ? <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500"><RefreshCw size={15} className="animate-spin text-[#124BFF]" /> Loading reminders…</div> : alerts.length === 0 ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{error ? "Reminders could not be loaded." : "No pending notifications match these filters."}</div> : <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {alerts.map((alert) => {
            const overdue = alert.stateTag === "OVERDUE";
            const dueToday = alert.stateTag === "DUE_TODAY";
            const info = alert.stateTag === "INFO";
            const tone = overdue ? "bg-rose-50 text-rose-700" : dueToday ? "bg-amber-50 text-amber-800" : info ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-700";
            const iconTone = overdue ? "text-rose-600" : dueToday ? "text-amber-700" : info ? "text-slate-500" : "text-blue-600";
            return <article key={alert.id} className="flex flex-col gap-3 px-3 py-3.5 sm:flex-row sm:items-center sm:px-4">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`} aria-hidden="true">{overdue ? <AlertTriangle size={17} className={iconTone} /> : info ? <Info size={17} className={iconTone} /> : <Clock3 size={17} className={iconTone} />}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-[#0B1F40]">{alert.customerName ? `${alert.customerName} — ` : ""}{alert.title}</p><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{categoryLabel(alert.category)}</span></div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500"><span>{alert.dueDate ? `Due ${alert.dueDate}` : "No due date recorded"}</span>{alert.reminderReference && <span>Ref {alert.reminderReference}</span>}{alert.amountPaise !== undefined && <span className="font-semibold text-slate-700">₹{(alert.amountPaise / 100).toLocaleString("en-IN")}</span>}</div>
              </div>
              <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{dueDateLabel(alert)}</span>
              <div className="flex shrink-0 items-center gap-1.5 sm:ml-1"><Link href={alert.href} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#124BFF] hover:bg-blue-50">View record</Link>{!info && <><button type="button" disabled={alert.workflowState === "SNOOZED"} onClick={() => void snooze(alert.stateKey || alert.id)} className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-default disabled:opacity-55">{alert.workflowState === "SNOOZED" ? "Snoozed today" : "Remind later"}</button><button type="button" onClick={() => void acknowledge(alert.stateKey || alert.id)} aria-label={`Acknowledge ${alert.title}`} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Check size={14} /></button></>}</div>
              {alert.workflowState === "SNOOZED" && <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Automatic popup paused until the next IST day</span>}
            </article>;
          })}
        </div>}

        {!loading && total > 0 && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"><span>{total} matching reminders · Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>}

        <details className="group rounded-xl border border-slate-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-[#0B1F40]"><span>Payment follow-ups and history</span><ChevronDown size={16} className="text-slate-500 transition-transform group-open:rotate-180" /></summary>
          <div className="border-t border-slate-100 p-3 sm:p-4"><PaymentFollowupsPanel alerts={customerContextId ? alerts.filter((alert) => alert.customerId === customerContextId) : alerts} customerId={customerContextId} onRefresh={loadData} /></div>
        </details>
      </div>
    </AdminModulePage>
  );
}
