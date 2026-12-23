"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, Banknote, CalendarRange, Clock3, FileText, ReceiptText, Wallet } from "lucide-react";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { getDashboardCashDetails, type DashboardCashDetailMetric, type DashboardCashDetailRow } from "@/lib/data/dashboard-cash-analytics";
import type { DashboardCashAnalytics } from "@/lib/admin-controls/dashboard-cash-analytics";
import type { BusinessLine } from "@/types/admin";
import { formatPaise } from "@/types/admin";

type MetricKey = DashboardCashDetailMetric;
const cardConfig: Array<{ key: MetricKey; label: string; tone: string; icon: typeof FileText; note: string }> = [
  { key: "TAX_INVOICES", label: "Tax Invoice Collections", tone: "blue", icon: ReceiptText, note: "Cash received against tax invoices" },
  { key: "ADVANCES", label: "Advances Received", tone: "mint", icon: Wallet, note: "Cash received as advance" },
  { key: "OUTSTANDING", label: "Outstanding", tone: "peach", icon: Clock3, note: "Current valid invoice balances" },
  { key: "CASH_PROFIT", label: "Net Cash Profit", tone: "lavender", icon: ArrowUpRight, note: "Invoice cash less paid costs" },
  { key: "EXPENSES", label: "Expenses Paid", tone: "rose", icon: Banknote, note: "Recorded expense settlements" },
];
const amount = (value: number) => formatPaise(value);
const prettyDate = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const inrShort = (value: number) => { const rupees = value / 100; return rupees >= 10000000 ? `₹${(rupees / 10000000).toFixed(1)}Cr` : rupees >= 100000 ? `₹${(rupees / 1000).toFixed(0)}k` : amount(value); };

function downloadCsv(name: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
}

export function DashboardFinancialIntelligence({ analytics, division, from, to, scopeLabel }: { analytics: DashboardCashAnalytics | null; division: BusinessLine; from?: string; to?: string; scopeLabel: string }) {
  const [metric, setMetric] = useState<MetricKey | null>(null);
  const [monthContext, setMonthContext] = useState<{ from: string; to: string; label: string } | null>(null);
  const [rows, setRows] = useState<DashboardCashDetailRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<"DATE_DESC" | "AMOUNT_DESC" | "OLDEST_DUE">("DATE_DESC");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const [detailTotals, setDetailTotals] = useState({ amountPaise: 0, receivedPaise: 0, pendingPaise: 0 });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const requestSequence = useRef(0);

  const rangeFrom = monthContext?.from ?? from;
  const rangeTo = monthContext?.to ?? to;
  const loadDetails = useCallback(async (target: MetricKey, requestedPage: number) => {
    const request = ++requestSequence.current;
    setLoading(true); setError("");
    try {
      const result = await getDashboardCashDetails({ metric: target, division, from: rangeFrom, to: rangeTo, query, status, sort, page: requestedPage, pageSize: 10 });
      if (request !== requestSequence.current) return;
      setRows(result.rows); setPage(result.page); setPageCount(result.totalPages); setRowCount(result.total); setDetailTotals(result.totals);
    } catch (reason) { if (request === requestSequence.current) setError(reason instanceof Error ? reason.message : "Could not load financial detail."); }
    finally { if (request === requestSequence.current) setLoading(false); }
  }, [division, rangeFrom, rangeTo, query, status, sort]);
  useEffect(() => { if (metric) void loadDetails(metric, page); }, [metric, page, loadDetails]);
  useEffect(() => { setPage(1); }, [metric, query, status, sort]);
  const openMetric = (next: MetricKey, month?: { start: string; end: string; label: string }) => { setMetric(next); setMonthContext(month ? { from: month.start, to: month.end, label: month.label } : null); setQuery(""); setStatus("ALL"); setPage(1); setExpanded(null); };
  const close = () => { setMetric(null); setMonthContext(null); setExpanded(null); };
  const config = cardConfig.find((card) => card.key === metric);
  const cards = analytics ? [analytics.taxInvoiceCollections.receivedPaise, analytics.advances.receivedPaise, analytics.outstanding.totalPaise, analytics.cashProfit.netCashProfitPaise, analytics.expenses.paidPaise] : [0, 0, 0, 0, 0];
  const annualMax = useMemo(() => Math.max(1, ...(analytics?.annualTrend.flatMap((month) => [month.invoiceCollectionsPaise, month.expensesPaidPaise, Math.abs(month.netCashProfitPaise)]) || [])), [analytics]);
  const activeMonth = monthContext && analytics ? analytics.annualTrend.find((month) => month.key === monthContext.from.slice(0, 7)) : undefined;
  const cashSummary = activeMonth ? { received: activeMonth.invoiceCollectionsPaise, refunds: activeMonth.refundsPaise, costs: activeMonth.expensesPaidPaise + activeMonth.payrollPaidPaise + activeMonth.otherPaidCostsPaise, net: activeMonth.netCashProfitPaise } : analytics ? { received: analytics.cashProfit.taxInvoiceReceivedPaise, refunds: analytics.cashProfit.customerRefundsPaise, costs: analytics.cashProfit.totalPaidCostsPaise, net: analytics.cashProfit.netCashProfitPaise } : { received: 0, refunds: 0, costs: 0, net: 0 };
  const exportRows = async () => {
    if (!metric) return;
    setLoading(true); setError("");
    try {
      const first = await getDashboardCashDetails({ metric, division, from: rangeFrom, to: rangeTo, query, status, sort, page: 1, pageSize: 50 });
      const all: DashboardCashDetailRow[] = [...first.rows];
      for (let current = 2; current <= first.totalPages; current += 1) {
        const result = await getDashboardCashDetails({ metric, division, from: rangeFrom, to: rangeTo, query, status, sort, page: current, pageSize: 50 });
        all.push(...result.rows);
      }
      downloadCsv(`cenexa-${metric.toLocaleLowerCase()}-${rangeFrom || "all"}.csv`, [["Reference", "Customer or Payee", "Date", "Amount (paise)", "Received (paise)", "Pending (paise)", "Status", "Details"], ...all.map((row) => [row.number, row.name, row.date, row.amountPaise, row.receivedPaise, row.pendingPaise, row.status, row.meta || ""])]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Export could not be created."); }
    finally { setLoading(false); }
  };

  return <>
    <section aria-label="Financial overview">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-[18px] font-bold tracking-[-.02em] text-[#0B1F40]">Financial Overview</h2><p className="text-[13px] text-slate-500">Combined money movement · {scopeLabel}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{division === "COMBINED" ? "Combined divisions" : division === "WEB_DEV" ? "Web Development" : "Digital Marketing"}</span></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {cardConfig.map((card, index) => { const Icon = card.icon; return <button key={card.key} type="button" onClick={() => openMetric(card.key)} className="admin-dashboard-metric group min-h-[148px] text-left transition-colors hover:border-[#124BFF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#124BFF]" data-tone={card.tone} aria-label={`${card.label}, ${amount(cards[index])}. Open breakdown`}>
          <div className="flex items-start justify-between"><span className="admin-dashboard-metric__icon"><Icon size={18} /></span><ArrowUpRight size={16} className="text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
          <p className="admin-dashboard-metric__label">{card.label}</p><p className="admin-dashboard-metric__value text-[clamp(20px,2vw,27px)]">{analytics ? amount(cards[index]) : "—"}</p><p className="admin-dashboard-metric__note">{card.note}</p>
        </button>; })}
      </div>
    </section>

    <section className="admin-dashboard-panel" aria-labelledby="annual-cash-title">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h2 id="annual-cash-title" className="text-base font-bold text-[#0B1F40]">Annual Financial Performance</h2><p className="mt-1 text-xs text-slate-500">Rolling 12 months including this month · Actual cash basis</p></div><span className="rounded-full bg-[#E8F0FF] px-3 py-1 text-xs font-semibold text-[#124BFF]">Last 12 months</span></div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600"><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-[#124BFF]" />Tax invoice collections</span><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-[#F05A1A]" />Paid expenses</span><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-[#16A34A]" />Net cash profit</span><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-[#DC2626]" />Net cash loss</span></div>
      <div className="overflow-x-auto pb-1" role="region" aria-label="12 month cash chart; scroll horizontally on small screens" tabIndex={0}>
        <div className="relative min-w-[740px] pt-4"><div className="pointer-events-none absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between">{[0, 1, 2, 3, 4].map((line) => <div key={line} className="relative border-t border-dashed border-slate-200"><span className="absolute -left-0 top-0 -translate-y-1/2 bg-white pr-2 text-[10px] text-slate-500">{inrShort(annualMax * (4 - line) / 4)}</span></div>)}</div>
          <div className="relative z-10 flex h-[210px] items-end gap-1 pl-12 pr-1 sm:gap-2">{analytics?.annualTrend.map((month) => { const selected = hovered === month.key; const series = [{ value: month.invoiceCollectionsPaise, color: "#124BFF" }, { value: month.expensesPaidPaise, color: "#F05A1A" }, { value: Math.abs(month.netCashProfitPaise), color: month.netCashProfitPaise < 0 ? "#DC2626" : "#16A34A" }]; return <button type="button" key={month.key} className={`group relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-t-md px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#124BFF] ${selected ? "bg-slate-50" : ""}`} onMouseEnter={() => setHovered(month.key)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(month.key)} onBlur={() => setHovered(null)} onClick={() => openMetric("CASH_PROFIT", { start: month.start, end: month.end, label: `${month.label} ${month.key.slice(0, 4)}` })} aria-label={`${month.label} ${month.key.slice(0, 4)}: tax invoice collections ${amount(month.invoiceCollectionsPaise)}, expenses paid ${amount(month.expensesPaidPaise)}, net cash ${month.netCashProfitPaise < 0 ? "loss" : "profit"} ${amount(Math.abs(month.netCashProfitPaise))}. Open monthly details`}>
            {selected && <span className="absolute bottom-[calc(100%-6px)] left-1/2 z-20 w-max -translate-x-1/2 rounded-lg bg-[#0B1F40] px-2.5 py-2 text-left text-[10px] font-semibold leading-4 text-white shadow-lg"><b className="block">{month.label} {month.key.slice(0, 4)}</b><span className="text-blue-200">Collections {amount(month.invoiceCollectionsPaise)}</span><br /><span className="text-orange-200">Expenses {amount(month.expensesPaidPaise)}</span><br /><span className="text-emerald-200">Net cash {amount(month.netCashProfitPaise)}</span></span>}
            <span className="flex h-full w-full items-end justify-center gap-[2px]">{series.map((bar, index) => <i key={index} className="w-full max-w-4 rounded-t-[3px] transition-[height]" style={{ backgroundColor: bar.color, height: `${bar.value ? Math.max(2, (bar.value / annualMax) * 100) : 0}%` }} />)}</span><span className="mt-2 text-[10px] font-medium text-slate-500">{month.label}</span>
          </button>; })}</div>
        </div>
      </div>
    </section>

    <AdminDialog open={Boolean(metric)} onClose={close} size="large" label={`${config?.label || "Monthly cash"} breakdown`}>
      <div className="admin-dialog__header"><div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E8F0FF] text-[#124BFF]">{config ? <config.icon size={20} /> : <CalendarRange size={20} />}</span><div className="min-w-0"><h2 className="text-lg font-bold text-[#0B1F40]">{monthContext ? `${monthContext.label} Cash Analytics` : config?.label}</h2><p className="truncate text-xs text-slate-500">{monthContext ? `${monthContext.from} to ${monthContext.to}` : `${scopeLabel} · ${division === "COMBINED" ? "Combined divisions" : division === "WEB_DEV" ? "Web Development" : "Digital Marketing"}`}</p></div></div><button type="button" onClick={close} aria-label="Close financial breakdown" className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">×</button></div>
      <div className="admin-dialog__body space-y-4">
        {metric === "TAX_INVOICES" && analytics && <div className="grid grid-cols-3 gap-2">{[["Invoice value", detailTotals.amountPaise, "blue"], ["Received in period", detailTotals.receivedPaise, "green"], ["Current balance", detailTotals.pendingPaise, "orange"]].map(([label, value, tone]) => <div key={String(label)} className={`rounded-xl p-3 ${tone === "blue" ? "bg-[#E8F0FF]" : tone === "green" ? "bg-[#DDF5E9]" : "bg-[#FFF0DA]"}`}><p className="text-[11px] font-medium text-slate-600">{label}</p><p className="mt-1 text-base font-bold tabular-nums text-[#0B1F40]">{amount(Number(value))}</p></div>)}</div>}
        {metric === "ADVANCES" && analytics && <div className="grid grid-cols-3 gap-2">{[["Order balance", analytics.advances.pendingOrderBalancePaise], ["Received in period", analytics.advances.receivedPaise], ["Unapplied received", analytics.advances.unappliedPaise]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-[#E8F0FF] p-3"><p className="text-[11px] text-slate-600">{label}</p><p className="mt-1 text-base font-bold tabular-nums">{amount(Number(value))}</p></div>)}</div>}
        {metric === "OUTSTANDING" && analytics && <div className="grid grid-cols-2 gap-2 xl:grid-cols-5">{[["Current outstanding", analytics.outstanding.totalPaise, "bg-[#FFF0DA]"], ["Not yet due", analytics.outstanding.notYetDuePaise, "bg-[#DDF5E9]"], ["Overdue · 1–30 days", analytics.outstanding.overdue1To30Paise, "bg-[#FFF0DA]"], ["Overdue · 31–60 days", analytics.outstanding.overdue31To60Paise, "bg-[#FDE7E7]"], ["Overdue · 60+ days", analytics.outstanding.overdueOver60Paise, "bg-[#FDE7E7]"]].map(([label, value, tone]) => <div key={String(label)} className={`rounded-xl p-3 ${tone}`}><p className="text-[11px] text-slate-600">{label}</p><p className="mt-1 text-base font-bold tabular-nums">{amount(Number(value))}</p></div>)}</div>}
        {metric === "CASH_PROFIT" && analytics && <div className="grid gap-2 sm:grid-cols-3"><div className="rounded-xl bg-[#E8F0FF] p-3"><p className="text-[11px] text-slate-600">Tax invoice collections</p><p className="mt-1 text-lg font-bold tabular-nums text-[#124BFF]">{amount(cashSummary.received)}</p></div><div className="rounded-xl bg-[#FFF0DA] p-3"><p className="text-[11px] text-slate-600">Paid costs + refunds</p><p className="mt-1 text-lg font-bold tabular-nums text-[#B45309]">{amount(cashSummary.costs + cashSummary.refunds)}</p></div><div className="rounded-xl bg-[#DDF5E9] p-3"><p className="text-[11px] text-slate-600">Net cash profit</p><p className="mt-1 text-lg font-bold tabular-nums text-[#15803D]">{amount(cashSummary.net)}</p></div></div>}
        {metric === "EXPENSES" && analytics && <div className="grid grid-cols-3 gap-2">{[["Paid", analytics.expenses.paidPaise], ["Incurred", analytics.expenses.incurredPaise], ["Unpaid", analytics.expenses.unpaidPaise]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-600">{label}</p><p className="mt-1 text-base font-bold tabular-nums">{amount(Number(value))}</p></div>)}</div>}
        {metric === "CASH_PROFIT" && <p className="text-xs leading-5 text-slate-500">Cash basis: eligible tax invoice receipts less cash refunds and recorded paid costs. Advance deposits remain separate from invoice collections because allocation records do not preserve payment-level receipt provenance. The application itself is never counted as a second receipt. Expense records do not store a separate settlement date, so their recorded expense date is used for period grouping.</p>}
        {metric === "OUTSTANDING" && <p className="text-xs text-slate-500">Current invoice balances as of {analytics?.outstanding.asOfDate}; historical balances are not reconstructed.</p>}
        {metric === "EXPENSES" && <p className="text-xs text-slate-500">The expense ledger stores paid amount and expense date, but not a separate date for each settlement. Partial paid amounts are included once and grouped by recorded expense date.</p>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <div className="flex flex-wrap items-center gap-2"><label className="relative min-w-[190px] flex-1"><span className="sr-only">Search financial records</span><input className="admin-filter-control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference or customer…" /></label>{metric !== "CASH_PROFIT" && <label><span className="sr-only">Filter status</span><select className="admin-filter-control w-auto min-w-[135px]" value={status} onChange={(event) => setStatus(event.target.value)}>{metric === "TAX_INVOICES" ? <><option value="ALL">All statuses</option><option value="PAID">Paid</option><option value="PARTIAL">Partially paid</option><option value="UNPAID">Unpaid</option></> : metric === "OUTSTANDING" ? <><option value="ALL">All outstanding</option><option value="OVERDUE">Overdue only</option><option value="NOT_DUE">Not yet due</option></> : metric === "ADVANCES" ? <><option value="ALL">All statuses</option><option value="OPEN">Open</option><option value="PARTLY_PAID">Partly paid</option><option value="SETTLED">Settled</option></> : <><option value="ALL">All statuses</option><option value="PAID">Paid</option><option value="PART_PAID">Partially paid</option><option value="INCURRED_UNPAID">Unpaid</option></>}</select></label>}<label><span className="sr-only">Sort financial records</span><select className="admin-filter-control w-auto min-w-[145px]" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="DATE_DESC">Newest first</option><option value="AMOUNT_DESC">Highest amount</option>{metric === "OUTSTANDING" && <option value="OLDEST_DUE">Oldest due</option>}</select></label><button type="button" disabled={loading || !rowCount} onClick={() => void exportRows()} className="admin-action border border-slate-200 bg-white text-slate-700 disabled:opacity-50"><ArrowDownToLine size={15} />Export</button></div>
        <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-[720px]"><thead><tr><th className="text-left">Reference / customer</th><th className="text-left">Date</th><th className="text-right">Value</th><th className="text-right">{metric === "CASH_PROFIT" ? "Cash movement" : "Received"}</th><th className="text-right">Pending</th><th className="text-left">Status</th><th>History</th></tr></thead><tbody>{loading && rows.length === 0 ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading records…</td></tr> : rows.map((row) => <Fragment key={row.id}><tr><td>{row.href ? <a href={row.href} className="font-bold text-[#124BFF] hover:underline">{row.number}</a> : <b className="text-[#124BFF]">{row.number}</b>}<span className="mt-0.5 block text-xs text-slate-500">{row.name}{row.advanceAppliedPaise ? ` · Advance applied ${amount(row.advanceAppliedPaise)}` : ""}{row.meta && row.meta !== row.name ? ` · ${row.meta}` : ""}</span></td><td>{prettyDate(row.date)}{row.dueDate && <span className="mt-0.5 block text-[11px] text-slate-500">Due {prettyDate(row.dueDate)}</span>}</td><td className="text-right tabular-nums">{amount(row.amountPaise)}</td><td className={`text-right tabular-nums ${row.receivedPaise < 0 ? "text-rose-700" : "text-emerald-700"}`}>{amount(row.periodReceivedPaise ?? row.receivedPaise)}</td><td className="text-right tabular-nums text-amber-700">{amount(row.pendingPaise)}</td><td><span className="admin-status-badge" data-tone={row.status === "PAID" || row.status === "SETTLED" ? "positive" : row.status === "OVERDUE" ? "negative" : "warning"}>{row.status.replaceAll("_", " ")}</span></td><td className="text-center">{row.receipts?.length ? <button type="button" className="font-semibold text-[#124BFF]" aria-expanded={expanded === row.id} onClick={() => setExpanded(expanded === row.id ? null : row.id)}>{expanded === row.id ? "Hide" : `${row.receipts.length} receipt${row.receipts.length === 1 ? "" : "s"}`}</button> : <span className="text-slate-400">—</span>}</td></tr>{expanded === row.id && row.receipts?.map((receipt) => <tr key={receipt.id} className="bg-slate-50"><td className="pl-6 text-xs">{receipt.id}{receipt.reference && <span className="block text-slate-500">{receipt.reference}</span>}</td><td>{prettyDate(receipt.date)}</td><td className="text-right">—</td><td className="text-right font-semibold text-emerald-700">{amount(receipt.amountPaise)}</td><td className="text-right">—</td><td>{receipt.method}</td><td /></tr>)}</Fragment>)}</tbody>{rows.length > 0 && <tfoot><tr><td colSpan={2} className="font-bold">Filtered total · {rowCount} records</td><td className="text-right font-bold">{amount(detailTotals.amountPaise)}</td><td className="text-right font-bold text-emerald-700">{amount(detailTotals.receivedPaise)}</td><td className="text-right font-bold text-amber-700">{amount(detailTotals.pendingPaise)}</td><td colSpan={2} /></tr></tfoot>}</table></div>
        {!loading && rows.length === 0 && !error && <p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">No financial records match these filters.</p>}
        <div className="flex items-center justify-between text-xs text-slate-500"><span>Page {page} of {pageCount}</span><div className="flex gap-2"><button type="button" className="admin-action border border-slate-200 bg-white text-slate-700" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><button type="button" className="admin-action border border-slate-200 bg-white text-slate-700" disabled={page >= pageCount || loading} onClick={() => setPage(page + 1)}>Next</button></div></div>
      </div>
      <div className="admin-dialog__footer"><button type="button" className="admin-action border border-slate-200 bg-white text-slate-700" onClick={close}>Close</button><a href={metric === "ADVANCES" ? "/admin/finance/advances" : metric === "EXPENSES" ? "/admin/finance/expenses" : "/admin/finance/invoices"} className="admin-action admin-action--primary">View module</a></div>
    </AdminDialog>
  </>;
}
