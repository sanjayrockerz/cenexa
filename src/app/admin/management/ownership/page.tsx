"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import Link from "next/link";
import { getCustomers, getCustomersForExport } from "@/lib/data/customers";
import { getWorkers } from "@/lib/data/workers";
import { getCustomerResponsibilityHistory, reassignCustomerResponsibility } from "@/lib/data/agreements";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import type { CustomerEntity, WorkerEntity } from "@/types/admin";
import { History, UserRoundCheck } from "lucide-react";

type Responsibility = "ACCOUNT_MANAGER" | "SALES_REPRESENTATIVE" | "ACQUISITION_OWNER";

export default function OwnershipPage() {
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [selected, setSelected] = useState<CustomerEntity | null>(null);
  const [type, setType] = useState<Responsibility>("ACCOUNT_MANAGER");
  const [worker, setWorker] = useState("");
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<Record<string, unknown>[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE" | "ARCHIVED">("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (cause) { return { range: {}, error: cause instanceof Error ? cause.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (dateRange.error) throw new Error(dateRange.error);
      const result = await getCustomers({ query: debouncedQuery, division, status, dateFrom: dateRange.range.from, dateTo: dateRange.range.to, page, limit: 20 });
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setCustomers(result.customers);
      setTotal(result.total);
      setTotalPages(result.totalPages);
      if (selected && !result.customers.some((customer) => customer.id === selected.id)) setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load customer ownership records.");
      setCustomers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [dateRange, debouncedQuery, division, page, selected, status]);

  useEffect(() => { void loadCustomers(); }, [loadCustomers]);
  useEffect(() => {
    getWorkers({ status: "ACTIVE" }).then(setWorkers).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load active workers."));
  }, []);
  useEffect(() => {
    if (!selected) { setHistory([]); return; }
    getCustomerResponsibilityHistory(selected.id).then(setHistory).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load ownership history."));
  }, [selected]);

  const assign = () => {
    if (!selected || !worker) return;
    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await reassignCustomerResponsibility(selected.id, type, worker, reason);
      if (!result.success) { setError(result.error || "Reassignment failed."); return; }
      setMessage("Responsibility reassigned and recorded in history.");
      setReason("");
      await loadCustomers();
      setHistory(await getCustomerResponsibilityHistory(selected.id));
    });
  };

  const exportCustomers = async (format: ReportFormat) => {
    if (dateRange.error) { setError(dateRange.error); return; }
    try {
      const matches = await getCustomersForExport({ query, division, status, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
      await downloadReport("cenexa-customer-ownership.csv", [["Customer code", "Customer", "Division", "Status", "Account manager", "Sales representative", "Acquisition owner", "Created"], ...matches.map((customer) => [customer.code, customer.companyName, customer.businessDivisions.join("; "), customer.status, workers.find((item) => item.id === customer.accountManagerId)?.fullName || "Unassigned", workers.find((item) => item.id === customer.salesRepresentativeId)?.fullName || "Unassigned", workers.find((item) => item.id === customer.originalAcquisitionOwnerId)?.fullName || "Unassigned", customer.createdAt])], format);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to export customer ownership."); }
  };

  const setPreset = (value: AdminDatePreset) => {
    setDatePreset(value); setPage(1);
    if (value !== "CUSTOM") {
      try { const range = normalizeAdminDateRange(value); setDateFrom(range.from || ""); setDateTo(range.to || ""); }
      catch { setDateFrom(""); setDateTo(""); }
    }
  };

  return <AdminModulePage title="Customer ownership" description="Search customers and reassign accountable owners with an immutable responsibility history." badge="MANAGEMENT / OWNERSHIP" stats={[{ label: "Matching customers", value: loading || error ? "—" : String(total) }, { label: "Active workers", value: String(workers.length) }, { label: "Audit trail", value: "Enabled" }]}>
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
      <AdminFilterToolbar search={query} onSearchChange={(value) => { setQuery(value); setPage(1); }} searchPlaceholder="Search customer, code, contact or phone…" datePreset={datePreset} onDatePresetChange={setPreset} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); setPage(1); }} onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); setPage(1); }} division={division} onDivisionChange={(value) => { setDivision(value); setPage(1); }} status={status} statuses={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "ARCHIVED", label: "Archived" }]} onStatusChange={(value) => { setStatus(value as typeof status); setPage(1); }} onClear={() => { setQuery(""); setDebouncedQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivision("COMBINED"); setStatus("ALL"); setPage(1); }} onExport={(format) => { void exportCustomers(format); }} />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-3 py-3">Customer</th><th className="px-3 py-3">Account manager</th><th className="px-3 py-3">Sales representative</th><th className="px-3 py-3" /></tr></thead><tbody className="divide-y divide-slate-100">{customers.map((customer) => <tr key={customer.id} className={selected?.id === customer.id ? "bg-blue-50" : ""}><td className="px-3 py-3"><div className="font-semibold text-slate-900">{customer.companyName}</div><div className="font-mono text-[10px] text-slate-500">{customer.code}</div></td><td className="px-3 py-3 text-slate-700">{workers.find((item) => item.id === customer.accountManagerId)?.fullName || "Unassigned"}</td><td className="px-3 py-3 text-slate-700">{workers.find((item) => item.id === customer.salesRepresentativeId)?.fullName || "Unassigned"}</td><td className="px-3 py-3 text-right"><button type="button" onClick={() => setSelected(customer)} className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-[#124BFF]">Manage</button></td></tr>)}</tbody></table>
          {!loading && customers.length === 0 && <p className="p-6 text-center text-xs text-slate-500">{error ? "Customer ownership could not be loaded." : "No customers match these filters."}</p>}
          {loading && <p className="p-6 text-center text-xs text-slate-500">Loading matching customers…</p>}
          {!loading && total > 0 && <div className="flex items-center justify-between border-t border-slate-100 p-3 text-xs text-slate-600"><span>{total} matching · Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-black text-slate-900"><span className="flex items-center gap-2"><UserRoundCheck size={16} className="text-[#124BFF]" /> {selected ? selected.companyName : "Select a customer"}</span>{selected && <Link href={`/admin/customers/${selected.id}`} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">View customer financials</Link>}</div>
          {selected && <><p className="text-xs text-slate-500">Open the customer workspace for issued invoice value, payment methods, refunds, linked expenses and contribution.</p><label className="block text-xs font-semibold text-slate-700">Responsibility<select value={type} onChange={(event) => setType(event.target.value as Responsibility)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2"><option value="ACCOUNT_MANAGER">Account manager</option><option value="SALES_REPRESENTATIVE">Sales representative</option><option value="ACQUISITION_OWNER">Acquisition owner</option></select></label><label className="block text-xs font-semibold text-slate-700">New active worker<select value={worker} onChange={(event) => setWorker(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2"><option value="">Select worker</option>{workers.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.code}</option>)}</select></label><label className="block text-xs font-semibold text-slate-700">Reason<input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2" placeholder="Coverage change, leave, territory…" /></label><button type="button" disabled={pending || !worker || !reason.trim()} onClick={assign} className="rounded-lg bg-[#124BFF] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{pending ? "Saving…" : "Reassign and audit"}</button>{message && <p role="status" className="text-xs text-emerald-700">{message}</p>}<div className="border-t border-slate-100 pt-4"><div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800"><History size={14} /> History</div><div className="space-y-2">{history.length === 0 ? <p className="text-xs text-slate-500">No responsibility changes recorded.</p> : history.map((item) => <div key={String(item.id)} className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600"><span className="font-bold">{String(item.responsibility_type)}</span> · {String(item.created_at)}<div>{String(item.reason || "No reason provided")}</div></div>)}</div></div></>}
        </div>
      </div>
    </div>
  </AdminModulePage>;
}
