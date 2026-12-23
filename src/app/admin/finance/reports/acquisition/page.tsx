"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminStatusBadge } from "@/components/admin/admin-status-badge";
import { getCustomerAcquisitionAnalytics, type CustomerAcquisitionAnalytics } from "@/lib/data/customer-acquisition";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { formatPaise } from "@/types/admin";
import { ArrowDownToLine, Users } from "lucide-react";

const channelLabels: Record<string, string> = { META_ADS: "Meta Ads", INSTAGRAM: "Instagram", GOOGLE: "Google", REFERRAL: "Referral", FACEBOOK: "Facebook", WEBSITE: "Website", OTHER: "Other", DIRECT: "Direct (legacy)", COLD_OUTREACH: "Cold outreach (legacy)", UNATTRIBUTED: "Unattributed" };
const channelColors: Record<string, string> = { META_ADS: "#2864ed", INSTAGRAM: "#df2676", GOOGLE: "#16a34a", REFERRAL: "#7c3aed", FACEBOOK: "#1877f2", WEBSITE: "#0891b2", OTHER: "#94a3b8", DIRECT: "#64748b", COLD_OUTREACH: "#64748b", UNATTRIBUTED: "#cbd5e1" };

export default function CustomerAcquisitionPage() {
  const [data, setData] = useState<CustomerAcquisitionAnalytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [preset, setPreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const range = useMemo(() => normalizeAdminDateRange(preset, new Date(), { from: dateFrom, to: dateTo }), [preset, dateFrom, dateTo]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    void getCustomerAcquisitionAnalytics({ division, dateFrom: range.from, dateTo: range.to })
      .then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Acquisition analytics could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [division, range, retryKey]);

  const channels = data?.channels || [];
  const total = data?.totalCustomers || 0;
  const top = channels.find((channel) => channel.source !== "UNATTRIBUTED");
  const topShare = total && top ? Math.round(top.customerCount / total * 100) : 0;
  const activeSources = channels.filter((channel) => channel.customerCount > 0 && channel.source !== "UNATTRIBUTED").length;
  const maxCount = Math.max(1, ...channels.map((channel) => channel.customerCount));
  const maxMonth = Math.max(1, ...(data?.monthly || []).map((row) => row.customerCount));
  const recentMonths = [...new Set((data?.monthly || []).map((row) => row.month))].slice(-6);

  return <AdminModulePage title="Customer Acquisition" description="Customer growth and marketing channel performance" headerActions={<div className="flex flex-wrap gap-2"><label className="sr-only" htmlFor="acq-period">Reporting period</label><select id="acq-period" className="admin-filter-control w-[150px]" value={preset} onChange={(event) => setPreset(event.target.value as AdminDatePreset)}><option value="ALL">All Time</option><option value="THIS_MONTH">This Month</option><option value="LAST_MONTH">Last Month</option><option value="LAST_3_MONTHS">Last 3 Months</option><option value="LAST_6_MONTHS">Last 6 Months</option><option value="THIS_YEAR">This Year</option><option value="CUSTOM">Custom Range</option></select><label className="sr-only" htmlFor="acq-division">Business division</label><select id="acq-division" className="admin-filter-control w-[170px]" value={division} onChange={(event) => setDivision(event.target.value as typeof division)}><option value="COMBINED">Combined</option><option value="WEB_DEV">Web Development</option><option value="DIGITAL_MKT">Digital Marketing</option></select>{data && <button type="button" className="admin-action border border-slate-200 bg-white text-slate-700" onClick={() => void downloadReport("cenexa-customer-acquisition.csv", [["Source", "Customers", "Invoice Value", "Collections", "Outstanding"], ...channels.map((row) => [channelLabels[row.source] || row.source, row.customerCount, row.invoiceValuePaise / 100, row.collectionsPaise / 100, row.outstandingPaise / 100])], "csv")}><ArrowDownToLine size={15} /> Export</button>}</div>} stats={[
    { label: "New customers", value: loading ? "—" : String(total), tone: "blue", icon: <Users size={18} /> },
    { label: "Top channel", value: loading ? "—" : top ? channelLabels[top.source] || top.source : "—", tone: "purple" },
    { label: "Top channel share", value: loading ? "—" : `${topShare}%`, tone: "green" },
    { label: "Active sources", value: loading ? "—" : String(activeSources), tone: "orange" },
  ]}>
    {preset === "CUSTOM" && <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3"><label className="admin-form-field">From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label><label className="admin-form-field">To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label></div>}
    {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button className="ml-2 font-semibold underline" onClick={() => setRetryKey((value) => value + 1)}>Retry</button></div> : loading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">Loading customer acquisition data…</p> : <>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-chart-card h-auto" aria-labelledby="acq-channel-title"><div><h2 id="acq-channel-title" className="text-base font-bold text-[#0B1F40]">Customers by acquisition channel</h2><p className="mt-1 text-xs text-slate-500">Distinct customer accounts in the selected period</p></div>{channels.length === 0 ? <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No customers were attributed in this period.</p> : <div className="space-y-4">{channels.map((row) => <div key={row.source}><div className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 text-slate-700"><i className="size-2.5 rounded-full" style={{ backgroundColor: channelColors[row.source] || "#64748b" }} />{channelLabels[row.source] || row.source}</span><span className="whitespace-nowrap"><strong>{row.customerCount} customers</strong><span className="ml-2 text-slate-500">{total ? Math.round(row.customerCount / total * 100) : 0}%</span></span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${row.customerCount / maxCount * 100}%`, backgroundColor: channelColors[row.source] || "#64748b" }} /></div></div>)}</div>}</section>
        <section className="admin-chart-card h-auto" aria-labelledby="acq-mix-title"><div><h2 id="acq-mix-title" className="text-base font-bold text-[#0B1F40]">Acquisition channel mix</h2><p className="mt-1 text-xs text-slate-500">Share of customer accounts by source</p></div>{total === 0 ? <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No customer attribution to display.</p> : <div className="grid items-center gap-5 sm:grid-cols-[190px_minmax(0,1fr)]"><div className="mx-auto grid size-44 place-items-center rounded-full" role="img" aria-label="Customer acquisition channel distribution" style={{ background: `conic-gradient(${channels.map((row, index) => `${channelColors[row.source] || "#64748b"} ${channels.slice(0, index).reduce((sum, value) => sum + value.customerCount / total * 100, 0)}% ${channels.slice(0, index + 1).reduce((sum, value) => sum + value.customerCount / total * 100, 0)}%`).join(", ")})` }}><div className="grid size-28 place-content-center rounded-full bg-white text-center"><strong className="text-2xl">{total}</strong><span className="text-[11px] text-slate-500">Customers</span></div></div><div className="space-y-2">{channels.map((row) => <div key={row.source} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ backgroundColor: channelColors[row.source] || "#64748b" }} />{channelLabels[row.source] || row.source}</span><strong>{Math.round(row.customerCount / total * 100)}%</strong></div>)}</div></div>}</section>
      </div>
      <section className="admin-chart-card h-auto" aria-labelledby="acq-growth-title"><div><h2 id="acq-growth-title" className="text-base font-bold text-[#0B1F40]">Monthly customer acquisition</h2><p className="mt-1 text-xs text-slate-500">New customer registrations by source</p></div>{recentMonths.length === 0 ? <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No monthly registrations are available for this period.</p> : <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{recentMonths.map((month) => { const rows = (data?.monthly || []).filter((row) => row.month === month); return <div key={month} className="min-w-0"><div className="flex h-32 items-end overflow-hidden rounded-lg bg-slate-50 p-1"><div className="flex w-full flex-col-reverse overflow-hidden rounded" style={{ height: `${Math.max(5, rows.reduce((sum, row) => sum + row.customerCount, 0) / maxMonth * 100)}%` }}>{rows.map((row) => <span key={row.source} style={{ height: `${row.customerCount / rows.reduce((sum, value) => sum + value.customerCount, 0) * 100}%`, minHeight: 3, backgroundColor: channelColors[row.source] || "#64748b" }} />)}</div></div><p className="mt-2 truncate text-center text-[11px] text-slate-500">{new Date(`${month}-01T12:00:00`).toLocaleDateString("en", { month: "short", year: "2-digit" })}</p></div>; })}</div>}</section>
      <section className="admin-chart-card h-auto overflow-hidden" aria-labelledby="acq-financial-title"><div><h2 id="acq-financial-title" className="text-base font-bold text-[#0B1F40]">Financial performance by channel</h2><p className="mt-1 text-xs text-slate-500">Lifetime issued invoices and recorded collections for customers acquired in the selected period</p></div><div className="overflow-x-auto"><table className="min-w-[760px]"><thead><tr><th className="text-left">Channel</th><th className="text-right">Customers</th><th className="text-right">Invoice value</th><th className="text-right">Collections</th><th className="text-right">Outstanding</th></tr></thead><tbody>{channels.map((row) => <tr key={row.source}><td><AdminStatusBadge status={row.source}>{channelLabels[row.source] || row.source}</AdminStatusBadge></td><td className="text-right tabular-nums">{row.customerCount}</td><td className="text-right tabular-nums">{formatPaise(row.invoiceValuePaise)}</td><td className="text-right tabular-nums">{formatPaise(row.collectionsPaise)}</td><td className="text-right tabular-nums">{formatPaise(row.outstandingPaise)}</td></tr>)}</tbody></table></div><p className="text-xs text-slate-500">Customer counts follow registration date filters. Financial totals include the customers’ lifetime records. Unattributed historical records are kept separate from Other.</p></section>
    </>}
  </AdminModulePage>;
}
