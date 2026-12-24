"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Download, Eye, Plus } from "lucide-react";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { getAdvancePage, getAdvancesForExport, getAdvanceAllocationSummary } from "@/lib/data/advances";
import { getProjectPaymentContext } from "@/lib/data/project-payment-context";
import { getProjects } from "@/lib/data/projects";
import { type AdvanceOrderEntity, type ProjectEntity, formatPaise } from "@/types/admin";
import { paymentMethodLabel } from "@/lib/admin-controls/payment-methods";

type ProjectContext = Awaited<ReturnType<typeof getProjectPaymentContext>>;
const statusName = (status: string) => status === "SETTLED" ? "Settled" : status === "PARTLY_PAID" ? "Partially paid" : status === "CANCELLED" ? "Cancelled" : "Open";

export default function AdvancesPage() {
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [summary, setSummary] = useState({ receivedPaise: 0, appliedPaise: 0, unappliedPaise: 0 });
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [status, setStatus] = useState<"ALL" | "OPEN" | "PARTLY_PAID" | "SETTLED" | "CANCELLED">("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [context, setContext] = useState<ProjectContext | null>(null);
  const requestCount = useRef(0);
  const dateResult = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const load = async () => {
    const request = ++requestCount.current;
    if (dateResult.error) { setError(dateResult.error); setLoading(false); return; }
    if (search !== debouncedSearch) { setLoading(true); return; }
    setLoading(true);
    try {
      const options = { division, status, query: debouncedSearch, dateFrom: dateResult.range.from, dateTo: dateResult.range.to };
      const [result, totals] = await Promise.all([getAdvancePage({ ...options, page, limit: 20 }), getAdvanceAllocationSummary(options)]);
      if (request !== requestCount.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setAdvances(result.advances); setTotal(result.total); setTotalPages(result.totalPages); setSummary(totals); setError("");
    } catch (error) { if (request === requestCount.current) setError(error instanceof Error ? error.message : "Unable to load advances."); }
    finally { if (request === requestCount.current) setLoading(false); }
  };
  useAdminRefresh(load);
  useEffect(() => { getProjects().then(setProjects).catch(() => {}); }, []);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedSearch(search), 300); return () => window.clearTimeout(timer); }, [search]);
  useEffect(() => { void load(); return () => { requestCount.current += 1; }; }, [division, status, search, debouncedSearch, dateResult, page]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("advanceId");
    if (id) setExpandedId(id);
  }, []);
  useEffect(() => {
    const advance = advances.find((item) => item.id === expandedId);
    if (!advance?.projectId) { setContext(null); return; }
    let active = true;
    getProjectPaymentContext(advance.projectId).then((result) => { if (active) setContext(result); }).catch(() => { if (active) setContext(null); });
    return () => { active = false; };
  }, [advances, expandedId]);
  const projectName = (id?: string) => projects.find((project) => project.id === id)?.name || "No project";
  const exportRows = (format: ReportFormat) => { void (async () => {
    try {
      const rows = await getAdvancesForExport({ division, status, query: search, dateFrom: dateResult.range.from, dateTo: dateResult.range.to });
      await downloadReport("cenexa-advances", [["Advance Number", "Customer", "Project", "Created", "Project / Order Value (INR)", "Advance Received (INR)", "Advance Balance (INR)", "Status"], ...rows.map((advance) => [advance.advanceNumber, advance.customerName || "", projectName(advance.projectId), advance.createdAt.slice(0, 10), advance.totalOrderValuePaise / 100, advance.receivedPaise / 100, advance.balancePaise / 100, statusName(advance.status)])], format);
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to export advances."); }
  })(); };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-[#17212b]">Advances</h1><Link href="/admin/finance/payments?new=advance" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#124BFF] px-4 text-sm font-semibold text-white"><Plus size={16} /> Record Advance</Link></div>
    <section aria-label="Advance totals for matching records" className="grid gap-3 sm:grid-cols-3">{[["Advance received", summary.receivedPaise], ["Applied advances", summary.appliedPaise], ["Unapplied advances", summary.unappliedPaise]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><strong className="mt-1 block text-xl tabular-nums text-[#17212b]">{loading ? "?" : formatPaise(Number(value))}</strong></div>)}</section>
    <AdminFilterToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} searchPlaceholder="Search advances?" datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={setDateFrom} onDateToChange={setDateTo} division={division} onDivisionChange={(value) => { setDivision(value); setPage(1); }} status={status} statuses={[{ value: "OPEN", label: "Open" }, { value: "PARTLY_PAID", label: "Partially paid" }, { value: "SETTLED", label: "Settled" }, { value: "CANCELLED", label: "Cancelled" }]} onStatusChange={(value) => { setStatus(value as typeof status); setPage(1); }} onClear={() => { setSearch(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivision("COMBINED"); setStatus("ALL"); setPage(1); }} onExport={exportRows} />
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[800px] text-left text-xs"><thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="p-3">Advance No.</th><th className="p-3">Customer</th><th className="p-3">Project</th><th className="p-3 text-right">Project / Order Value</th><th className="p-3 text-right">Received</th><th className="p-3 text-right">Balance</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr></thead>
    <tbody className="divide-y divide-slate-100">{loading || search !== debouncedSearch ? <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading advances?</td></tr> : advances.length === 0 ? <tr><td colSpan={8} className="p-8 text-center text-slate-500">No advances match these filters.</td></tr> : advances.map((advance) => <tr key={advance.id} className="align-top"><td colSpan={8} className="p-0">
      <button type="button" aria-expanded={expandedId === advance.id} onClick={() => setExpandedId(expandedId === advance.id ? null : advance.id)} className="grid w-full grid-cols-[100px_minmax(120px,1fr)_minmax(120px,1fr)_135px_115px_115px_105px_55px] items-center text-left hover:bg-slate-50">
        <span className="p-3 font-semibold text-[#124BFF]">{advance.advanceNumber}</span><span className="p-3">{advance.customerName}</span><span className="p-3 text-slate-600">{projectName(advance.projectId)}</span><span className="p-3 text-right tabular-nums">{formatPaise(advance.totalOrderValuePaise)}</span><span className="p-3 text-right tabular-nums">{formatPaise(advance.receivedPaise)}</span><span className="p-3 text-right tabular-nums">{formatPaise(advance.balancePaise)}</span><span className="p-3">{statusName(advance.status)}</span><span className="p-3 text-right">{expandedId === advance.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</span>
      </button>
      {expandedId === advance.id && <div className="space-y-5 border-t border-slate-200 bg-slate-50/40 p-4">
        <div className="grid gap-3 sm:grid-cols-3">{[["Project / order value", advance.totalOrderValuePaise], ["Initial advance and later advance receipts", advance.receivedPaise], ["Advance order balance", advance.balancePaise]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-white p-3"><span className="block text-slate-500">{label}</span><strong className="mt-1 block text-sm">{formatPaise(Number(value))}</strong></div>)}</div>
        {context && context.project.id === advance.projectId && <div className="grid gap-3 sm:grid-cols-3">{[["Total project received", context.reconciliation.receivedPaise], ["Remaining project balance", context.reconciliation.remainingProjectPaise], ["Advance applied to invoices", context.allocations.filter((allocation) => allocation.advanceId === advance.id).reduce((sum, allocation) => sum + allocation.amountPaise, 0)]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-white p-3"><span className="block text-slate-500">{label}</span><strong className="mt-1 block text-sm">{formatPaise(Number(value))}</strong></div>)}</div>}
        <div><h3 className="mb-2 text-sm font-semibold">Payment history</h3><div className="divide-y divide-slate-200">{context && context.project.id === advance.projectId ? context.payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><div><strong>{payment.projectPaymentType === "ADVANCE" || payment.advanceId === advance.id ? "Advance" : "Settlement"}</strong><span className="ml-2 text-slate-500">{payment.paymentDate} ? {paymentMethodLabel(payment.paymentMode)}{payment.referenceNote ? " ? " + payment.referenceNote : ""}</span></div><strong>{formatPaise(payment.amountPaise)}</strong></div>) : advance.instalments.filter((item) => item.status === "PAID").map((item) => <div key={item.id} className="flex justify-between py-2"><span>Advance payment ? {item.paidDate || item.dueDate}</span><strong>{formatPaise(item.amountPaise)}</strong></div>)}</div></div>
        <div><h3 className="mb-2 text-sm font-semibold">Linked documents</h3><div className="flex flex-wrap gap-3">{advance.invoiceId ? <><a href={"/api/admin/invoices/" + advance.invoiceId + "/pdf"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#124BFF]"><Eye size={14} /> Original advance</a><a href={"/api/admin/invoices/" + advance.invoiceId + "/pdf"} download={advance.advanceNumber + ".pdf"} className="inline-flex items-center gap-1 text-[#124BFF]"><Download size={14} /> Download</a></> : <a href={"/api/admin/advances/" + advance.id + "/pdf"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#124BFF]"><Eye size={14} /> Original advance</a>}
        {!advance.invoiceId && <a href={"/api/admin/advances/" + advance.id + "/pdf"} download={advance.advanceNumber + ".pdf"} className="inline-flex items-center gap-1 text-[#124BFF]"><Download size={14} /> Download</a>}
        {context?.invoices.filter((invoice) => invoice.invoiceType === "TAX_INVOICE" && invoice.status !== "CANCELLED").map((invoice) => <span key={invoice.id} className="inline-flex gap-3"><a href={"/api/admin/invoices/" + invoice.id + "/pdf"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#124BFF]"><Eye size={14} /> {invoice.invoiceNumber}</a><a href={"/api/admin/invoices/" + invoice.id + "/pdf"} download={invoice.invoiceNumber + ".pdf"} className="text-[#124BFF]"><Download size={14} /></a></span>)}</div></div>
        {context?.reconciliation.fullyReconciled && <p className="rounded-lg bg-emerald-50 p-3 text-center font-semibold text-emerald-700">Project Payments Completed</p>}
        {context && context.project.id === advance.projectId && context.reconciliation.remainingProjectPaise === 0 && !context.reconciliation.fullyReconciled && <Link href={"/admin/finance/invoices/new?customerId=" + advance.customerId + "&projectId=" + advance.projectId} className="inline-flex h-9 items-center rounded-lg border border-[#124BFF] px-3 font-semibold text-[#124BFF]">Prepare final INVOICE</Link>}
        {advance.projectId && <Link href={"/admin/projects/" + advance.projectId} className="text-[#124BFF] hover:underline">View project financial history</Link>}
      </div>}
    </td></tr>)}</tbody></table></div>
    <div className="flex items-center justify-between text-xs text-slate-600"><span>{total} advances ? Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>
  </div>;
}
