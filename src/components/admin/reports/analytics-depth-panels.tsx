"use client";

import { formatPaise } from "@/types/admin";
import { displayLabel } from "@/lib/admin-controls/display-labels";
import { getFinancialReportsData } from "@/lib/data/dashboard-metrics";

type AnalyticsData = Awaited<ReturnType<typeof getFinancialReportsData>>;
type View = "ageing" | "profitability" | "customers";

const card = "min-w-0 rounded-xl border border-slate-200 bg-white p-4";

function AmountBar({ label, amountPaise, totalPaise, tone = "bg-blue-500" }: { label: string; amountPaise: number; totalPaise: number; tone?: string }) {
  const width = totalPaise > 0 ? Math.min(100, Math.abs(amountPaise) / totalPaise * 100) : 0;
  return <div>
    <div className="mb-1 flex items-center justify-between gap-3 text-xs"><span className="text-slate-600">{label}</span><strong className="shrink-0 tabular-nums text-slate-800">{formatPaise(amountPaise)}</strong></div>
    <div className="h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${tone}`} style={{ width: `${width}%` }} /></div>
  </div>;
}

function Receivables({ data }: { data: AnalyticsData }) {
  const r = data.receivables;
  const cards = [
    ["Total outstanding", r.outstandingPaise, "bg-[#eaf0ff] text-[#315fca]"],
    ["Overdue", r.overduePaise, "bg-[#fde8eb] text-[#c82d4c]"],
    ["Due this week", r.dueThisWeekPaise, "bg-[#fff1d7] text-[#a86608]"],
    ["Due later", r.dueLaterPaise, "bg-[#e6f6ed] text-[#16804a]"],
  ] as const;
  return <div className="space-y-4">
    <section className={card}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-sm font-bold text-[#0B1F40]">Receivables &amp; collection tracking</h2><p className="mt-1 text-xs text-slate-500">Open invoice balances as of {new Date(`${r.asOfDate}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}. This balance is separate from collections in the selected period.</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">As of date</span></div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, amount, tone]) => <div key={label} className={`rounded-lg p-3 ${tone}`}><p className="text-xs font-medium opacity-80">{label}</p><p className="mt-1 text-lg font-bold tabular-nums">{formatPaise(amount)}</p></div>)}</div>
    </section>
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
      <section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Due-date ageing</h3><p className="mt-1 text-xs text-slate-500">Age is measured from invoice due date. Not-yet-due balances are separated.</p><div className="mt-4 space-y-3">{r.dueBuckets.length ? r.dueBuckets.map((row, i) => <AmountBar key={row.label} label={row.label} amountPaise={row.amountPaise} totalPaise={r.outstandingPaise} tone={["bg-slate-400", "bg-blue-500", "bg-amber-400", "bg-orange-500", "bg-rose-600"][i % 5]} />) : <p className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No open receivables.</p>}</div></section>
      <section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Customer collection priorities</h3><p className="mt-1 text-xs text-slate-500">Customers ordered by open invoice balance.</p>{r.customers.filter((row) => row.outstandingPaise > 0).length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[500px] text-left text-xs"><thead className="text-slate-500"><tr><th className="py-2 font-medium">Customer</th><th className="py-2 text-right font-medium">Open invoices</th><th className="py-2 text-right font-medium">Overdue</th><th className="py-2 text-right font-medium">Outstanding</th></tr></thead><tbody>{r.customers.filter((row) => row.outstandingPaise > 0).map((row) => <tr key={row.name} className="border-t border-slate-100"><td className="py-2.5 font-semibold text-slate-800">{row.name}</td><td className="py-2.5 text-right tabular-nums">{row.invoiceCount}</td><td className="py-2.5 text-right tabular-nums text-rose-700">{formatPaise(row.overduePaise)}</td><td className="py-2.5 text-right font-semibold tabular-nums">{formatPaise(row.outstandingPaise)}</td></tr>)}</tbody></table></div> : <p className="mt-4 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No outstanding customer balances.</p>}</section>
    </div>
    <section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Balance reconciliation</h3><p className="mt-1 text-xs text-slate-500">This forecast contains open invoice balances only. Invoice-linked advance and EMI schedules are not added separately because that could count the same obligation twice.</p><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-lg bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Not yet due</span><strong className="mt-1 block tabular-nums">{formatPaise(r.notDuePaise)}</strong></div><div className="rounded-lg bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Due this week</span><strong className="mt-1 block tabular-nums">{formatPaise(r.dueThisWeekPaise)}</strong></div><div className="rounded-lg bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Past due</span><strong className="mt-1 block tabular-nums text-rose-700">{formatPaise(r.overduePaise)}</strong></div><div className="rounded-lg bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Reconciled open balance</span><strong className="mt-1 block tabular-nums">{formatPaise(r.notDuePaise + r.overduePaise)}</strong></div></div></section>
  </div>;
}

function Profitability({ data }: { data: AnalyticsData }) {
  const f = data.financial;
  const costs = f.totalExpensesPaise + f.totalPayrollAccruedPaise + f.totalReferralAccruedPaise;
  const margin = f.totalInvoicedPaise ? `${(f.netProfitPaise / f.totalInvoicedPaise * 100).toFixed(1)}%` : "—";
  return <div className="space-y-4">
    <section className={card}><div><h2 className="text-sm font-bold text-[#0B1F40]">Expenses &amp; profitability</h2><p className="mt-1 text-xs text-slate-500">Invoice-basis value less recognized accrual costs for the selected period. This is operational contribution, not statutory net profit.</p></div><div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">{[["Invoice-basis revenue", formatPaise(f.totalInvoicedPaise), "bg-[#eaf0ff]"], ["Recognized direct costs", formatPaise(costs), "bg-[#fff0df]"], ["Contribution", formatPaise(f.netProfitPaise), f.netProfitPaise < 0 ? "bg-rose-50" : "bg-[#e6f6ed]"], ["Contribution margin", margin, "bg-violet-50"]].map(([label, value, tone]) => <div key={label} className={`rounded-lg p-3 ${tone}`}><span className="text-xs text-slate-600">{label}</span><strong className={`mt-1 block text-lg tabular-nums ${label === "Contribution" && f.netProfitPaise < 0 ? "text-rose-700" : "text-[#17233d]"}`}>{value}</strong></div>)}</div></section>
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2"><section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Direct cost distribution</h3><p className="mt-1 text-xs text-slate-500">Recognized costs for the selected period</p><div className="mt-4 space-y-3">{data.expenseBreakdown.length ? data.expenseBreakdown.map((row, i) => <AmountBar key={row.category} label={displayLabel(row.category)} amountPaise={row.amountPaise} totalPaise={costs} tone={["bg-blue-500", "bg-emerald-500", "bg-violet-500", "bg-orange-500"][i % 4]} />) : <p className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No recognized costs in this period.</p>}</div><p className="mt-4 rounded-lg bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">Expense, payroll and referral accruals come from the existing financial services. Payments and payouts are not added a second time.</p></section>
      <section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Contribution bridge</h3><p className="mt-1 text-xs text-slate-500">Selected-period operational calculation</p><div className="mt-4 space-y-3 text-xs">{[["Invoice-basis value", f.totalInvoicedPaise, "text-blue-700"], ["Expenses", -f.totalExpensesPaise, "text-orange-700"], ["Payroll accrued", -f.totalPayrollAccruedPaise, "text-violet-700"], ["Referral commissions accrued", -f.totalReferralAccruedPaise, "text-emerald-700"]].map(([label, amount, tone]) => <div key={String(label)} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2"><span className="text-slate-600">{label}</span><strong className={`tabular-nums ${tone}`}>{formatPaise(Number(amount))}</strong></div>)}<div className="flex items-center justify-between gap-3 pt-1 text-sm"><span className="font-semibold text-slate-800">Contribution</span><strong className={`tabular-nums ${f.netProfitPaise < 0 ? "text-rose-700" : "text-[#17233d]"}`}>{formatPaise(f.netProfitPaise)}</strong></div></div></section></div>
  </div>;
}

function CustomerDivision({ data }: { data: AnalyticsData }) {
  const divisions = [{ name: "Web Development", value: data.divisionComparison.webDev }, { name: "Digital Marketing", value: data.divisionComparison.digitalMkt }];
  return <div className="space-y-4"><section className={card}><h2 className="text-sm font-bold text-[#0B1F40]">Division performance</h2><p className="mt-1 text-xs text-slate-500">Invoice, collection and accrual activity for the selected period.</p><div className="mt-4 grid gap-3 xl:grid-cols-2">{divisions.map(({ name, value }) => { const costs = value.totalExpensesPaise + value.totalPayrollAccruedPaise + value.totalReferralAccruedPaise; const maximum = Math.max(1, value.totalInvoicedPaise, value.totalCollectedPaise, costs, Math.abs(value.netProfitPaise)); return <div key={name} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"><h3 className="text-xs font-bold text-slate-800">{name}</h3><div className="mt-3 space-y-3"><AmountBar label="Invoice-basis revenue" amountPaise={value.totalInvoicedPaise} totalPaise={maximum} tone="bg-blue-500"/><AmountBar label="Collections" amountPaise={value.totalCollectedPaise} totalPaise={maximum} tone="bg-emerald-500"/><AmountBar label="Accrued costs" amountPaise={costs} totalPaise={maximum} tone="bg-orange-400"/><AmountBar label="Contribution" amountPaise={value.netProfitPaise} totalPaise={maximum} tone={value.netProfitPaise < 0 ? "bg-rose-500" : "bg-violet-500"}/></div></div>; })}</div></section>
    <section className={card}><h3 className="text-sm font-bold text-[#0B1F40]">Customer financial performance</h3><p className="mt-1 text-xs text-slate-500">Invoice and collection activity use the selected period. Outstanding balances are as of {data.receivables.asOfDate}.</p>{data.receivables.customers.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="text-slate-500"><tr><th className="py-2 font-medium">Customer</th><th className="py-2 text-right font-medium">Invoices</th><th className="py-2 text-right font-medium">Invoice value</th><th className="py-2 text-right font-medium">Collections</th><th className="py-2 text-right font-medium">As-of outstanding</th></tr></thead><tbody>{data.receivables.customers.map((row) => <tr key={row.name} className="border-t border-slate-100"><td className="py-2.5 font-semibold text-slate-800">{row.name}</td><td className="py-2.5 text-right tabular-nums">{row.invoiceCount}</td><td className="py-2.5 text-right tabular-nums">{formatPaise(row.invoicedPaise)}</td><td className="py-2.5 text-right tabular-nums">{formatPaise(row.collectedPaise)}</td><td className="py-2.5 text-right font-semibold tabular-nums">{formatPaise(row.outstandingPaise)}</td></tr>)}</tbody></table></div> : <p className="mt-4 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No customer activity in this period.</p>}</section></div>;
}

export function AnalyticsDepthPanels({ view, data }: { view: View; data: AnalyticsData }) {
  if (view === "ageing") return <Receivables data={data} />;
  if (view === "profitability") return <Profitability data={data} />;
  return <CustomerDivision data={data} />;
}
