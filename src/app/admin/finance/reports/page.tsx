"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise } from "@/types/admin";
import { getFinancialReportsData } from "@/lib/data/dashboard-metrics";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import { Section83ReportExplorer } from "@/components/admin/reports/section83-report-explorer";
import { Banknote, BriefcaseBusiness, FileText, Lock, TrendingUp, Wallet } from "lucide-react";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { displayLabel } from "@/lib/admin-controls/display-labels";

export default function ReportsPage() {
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [data, setData] = useState<Awaited<ReturnType<typeof getFinancialReportsData>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showMfaDialog, setShowMfaDialog] = useState(false);
  const [preset, setPreset] = useState<AdminDatePreset>("THIS_MONTH");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<"overview" | "cash" | "ageing" | "reports">("overview");
  const [chartGrouping, setChartGrouping] = useState<"daily" | "weekly" | "monthly">("monthly");

  const dateRange = useMemo(() => {
    try {
      return normalizeAdminDateRange(preset, new Date(), { from: fromDate, to: toDate });
    } catch {
      return { from: undefined, to: undefined };
    }
  }, [preset, fromDate, toDate]);
  const invalidDateRange = preset === "CUSTOM" && Boolean(fromDate && toDate && fromDate > toDate);

  const loadReports = useCallback(async (div: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT", range = dateRange) => {
    setError(null);
    setMfaRequired(false);
    setData(null);
    setLoading(true);
    try {
      const res = await getFinancialReportsData(div, range);
      setData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load reports.";
      if (msg.includes("MFA_STEP_UP_REQUIRED")) {
        setMfaRequired(true);
        setShowMfaDialog(true);
      } else {
        console.error("Analytics load failed", err);
        setError("Analytics are temporarily unavailable. Retry to load the latest authorized data.");
      }
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    if (invalidDateRange) return;
    const timer = window.setTimeout(() => loadReports(division, dateRange), 150);
    return () => window.clearTimeout(timer);
  }, [division, dateRange, invalidDateRange, loadReports]);

  const fin = data?.financial;
  const aging = data?.aging;
  const webDev = data?.divisionComparison.webDev;
  const digitalMkt = data?.divisionComparison.digitalMkt;
  const groupedActivity = useMemo(() => {
    if (!data) return [];
    const buckets = new Map<string, { invoiceValuePaise: number; costsPaise: number; collectionsPaise: number }>();
    for (const point of data.activity) {
      const [year, month, day] = point.date.split("-").map(Number);
      let key = point.date;
      if (chartGrouping === "monthly") key = `${year}-${String(month).padStart(2, "0")}`;
      if (chartGrouping === "weekly") {
        const date = new Date(Date.UTC(year, month - 1, day));
        date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
        key = date.toISOString().slice(0, 10);
      }
      const bucket = buckets.get(key) || { invoiceValuePaise: 0, costsPaise: 0, collectionsPaise: 0 };
      bucket.invoiceValuePaise += point.invoiceValuePaise;
      bucket.costsPaise += point.costsPaise;
      bucket.collectionsPaise += point.collectionsPaise;
      buckets.set(key, bucket);
    }
    return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({ key, ...value, profitPaise: value.invoiceValuePaise - value.costsPaise }));
  }, [data, chartGrouping]);

  const handleExportCsv = async (format: ReportFormat) => {
    if (!fin || !aging || !webDev || !digitalMkt) return;
    const rows = [
      ["Metric", "Value (INR)"],
      ["Scope", division],
      ["Invoice-basis value", fin.totalInvoicedPaise / 100],
      ["Total Collected", fin.totalCollectedPaise / 100],
      ["Outstanding Receivables", fin.totalOutstandingPaise / 100],
      ["Total Refunds", fin.totalRefundsPaise / 100],
      ["Operating Expenses (Allocated)", fin.totalExpensesPaise / 100],
      ["Payroll Accrued", fin.totalPayrollAccruedPaise / 100],
      ["Payroll Paid Out", fin.totalPayrollPaidPaise / 100],
      ["Outstanding Worker Liability", fin.outstandingWorkerLiabilityPaise / 100],
      ["Referral Commissions Accrued", fin.totalReferralAccruedPaise / 100],
      ["Net Profit", fin.netProfitPaise / 100],
      ["Web Dev Invoiced", webDev.totalInvoicedPaise / 100],
      ["Web Dev Collected", webDev.totalCollectedPaise / 100],
      ["Digital Mkt Invoiced", digitalMkt.totalInvoicedPaise / 100],
      ["Digital Mkt Collected", digitalMkt.totalCollectedPaise / 100],
      ["Aging 0-30 Days", aging.bucket0to30Paise / 100],
      ["Aging 31-60 Days", aging.bucket31to60Paise / 100],
      ["Aging 61-90 Days", aging.bucket61to90Paise / 100],
      ["Aging 90+ Days", aging.bucket90PlusPaise / 100],
    ];
    await downloadReport(`cenexa-financial-report-${division.toLowerCase()}-${new Date().toISOString().split("T")[0]}`, rows, format);
  };

  return (
    <AdminModulePage
      title="Analytics & Reports"
      description="Financial performance, collections and obligations"
      badge="FINANCE / REPORTS"
    >
      <div className="mb-4 rounded-[12px] border border-[#e1e7f2] bg-white p-3 shadow-[0_4px_14px_rgba(38,56,104,.03)]">
        <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 text-xs">
          {(["COMBINED", "WEB_DEV", "DIGITAL_MKT"] as const).map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => setDivision(div)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                division === div
                  ? "bg-[#124BFF] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {div === "COMBINED" ? "Combined" : div === "WEB_DEV" ? "Web Development" : "Digital Marketing"}
            </button>
          ))}
        </div>

        <select value={preset} onChange={(e) => setPreset(e.target.value as AdminDatePreset)} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
          <option value="ALL">All Time</option>
          <option value="TODAY">Today</option>
          <option value="THIS_WEEK">This Week</option>
          <option value="THIS_MONTH">This Month</option>
          <option value="THIS_QUARTER">This Quarter</option>
          <option value="THIS_YEAR">This Year</option>
          <option value="CUSTOM">Custom Range</option>
        </select>
        {preset === "CUSTOM" && <>
          <input aria-label="From date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
          <input aria-label="To date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
        </>}
        <button type="button" onClick={() => { setPreset("ALL"); setFromDate(""); setToDate(""); }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Clear</button>

        <ReportExportControls disabled={!data || mfaRequired || loading || invalidDateRange} onExport={handleExportCsv} label="Export summary" />
        </div>
        {invalidDateRange && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">To date must be on or after the From date.</p>}
      </div>

      {mfaRequired && (
        <div className="p-6 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock size={18} className="text-[#124BFF] shrink-0" />
            <div>
              <p className="font-bold">Confidential P&amp;L Reports Locked</p>
              <p className="text-[11px] opacity-80">
                Two-factor TOTP verification is required to access financial analytics.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowMfaDialog(true)}
            className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold shrink-0 cursor-pointer"
          >
            Verify MFA
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => loadReports(division)} className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white">Retry</button>
        </div>
      )}

      {loading && <div className="mb-4 rounded-xl border border-[#dce8ff] bg-[#f4f8ff] p-4 text-xs font-medium text-[#526182]">Loading authorized financial data…</div>}

      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {[['overview','Overview'],['cash','Cash & Bank'],['ageing','Receivables'],['reports','Detailed Reports']].map(([key,label]) => <button key={key} type="button" onClick={() => setActiveView(key as typeof activeView)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${activeView === key ? 'bg-[#155dfc] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}
      </div>

      {activeView === "overview" && fin && <>
        <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Invoice value", value: formatPaise(fin.totalInvoicedPaise), note: "Issued in selected period", tone: "bg-[#e0eaff] text-[#155dfc]", icon: <FileText size={18} /> },
            { label: "Collections", value: formatPaise(fin.actualGrossCollectionsPaise), note: "Actual receipts in selected period", tone: "bg-[#dcf5e8] text-[#128347]", icon: <Wallet size={18} /> },
            { label: "Total costs", value: formatPaise(fin.totalExpensesPaise + fin.totalPayrollAccruedPaise + fin.totalReferralAccruedPaise), note: "Expenses, payroll and earned referrals", tone: "bg-[#fce9d9] text-[#c84d09]", icon: <BriefcaseBusiness size={18} /> },
            { label: "Net contribution", value: formatPaise(fin.netProfitPaise), note: "Invoice value less recognized costs", tone: fin.netProfitPaise < 0 ? "bg-[#fce2e5] text-[#b42318]" : "bg-[#e9e0fc] text-[#713bd1]", icon: <TrendingUp size={18} /> },
          ].map((metric) => <div key={metric.label} className={`min-h-[100px] rounded-xl border border-slate-200/70 p-3.5 ${metric.tone.split(" ")[0]}`}><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-600">{metric.label}</span><span aria-hidden="true" className={`grid h-8 w-8 place-items-center rounded-lg bg-white/70 ${metric.tone.split(" ")[1]}`}>{metric.icon}</span></div><div className="mt-1 text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[#17233d]">{metric.value}</div><p className="mt-0.5 truncate text-[11px] text-slate-600">{metric.note}</p></div>)}
        </div>
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:grid-cols-4">
          <div><p className="text-[11px] text-slate-500">Invoices raised</p><p className="mt-0.5 text-base font-semibold tabular-nums">{data?.invoiceCount ?? 0}</p></div>
          <div><p className="text-[11px] text-slate-500">Average invoice</p><p className="mt-0.5 text-base font-semibold tabular-nums">{data?.invoiceCount ? formatPaise(data.averageInvoiceValuePaise) : formatPaise(0)}</p></div>
          <div><p className="text-[11px] text-slate-500">Refunds processed</p><p className="mt-0.5 text-base font-semibold tabular-nums">{formatPaise(fin.totalRefundsPaise)}</p></div>
          <div><p className="text-[11px] text-slate-500">Profit margin</p><p className="mt-0.5 text-base font-semibold tabular-nums">{fin.totalInvoicedPaise ? `${(fin.netProfitPaise / fin.totalInvoicedPaise * 100).toFixed(1)}%` : "—"}</p></div>
        </div>
      </>}

      {activeView === "overview" && fin && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-sm font-bold text-[#0B1F40]">Financial performance</h2><p className="mt-1 text-xs text-slate-500">Invoice-basis value, accrued costs and invoice value less those costs.</p></div>
            <div role="group" aria-label="Chart grouping" className="flex rounded-lg bg-slate-100 p-1">{(["daily", "weekly", "monthly"] as const).map((group) => <button key={group} type="button" onClick={() => setChartGrouping(group)} className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${chartGrouping === group ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{group}</button>)}</div>
          </div>
          {groupedActivity.length === 0 ? <div className="grid min-h-64 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">No financial activity matches this period.</div> : <div className="overflow-x-auto"><svg role="img" aria-label={`Grouped ${chartGrouping} comparison chart`} viewBox={`0 0 ${Math.max(820, groupedActivity.length * 86 + 72)} 330`} className="h-[280px] min-w-full" style={{ width: `${Math.max(820, groupedActivity.length * 86 + 72)}px` }}>
            {(() => {
              const width = Math.max(820, groupedActivity.length * 86 + 72), top = 20, bottom = 266, plotHeight = bottom - top;
              const min = Math.min(0, ...groupedActivity.map((point) => point.profitPaise / 100));
              const max = Math.max(1, ...groupedActivity.flatMap((point) => [point.invoiceValuePaise, point.costsPaise]).map((value) => value / 100));
              const y = (value: number) => top + (max - value) / (max - min || 1) * plotHeight;
              const zeroY = y(0), count = groupedActivity.length, groupWidth = (width - 64) / count, barWidth = Math.min(15, groupWidth / 5);
              return <>
                {[0, 1, 2, 3, 4].map((index) => { const value = min + (max - min) * (4 - index) / 4; const yy = y(value); return <g key={index}><line x1="54" x2={width - 12} y1={yy} y2={yy} stroke="#e5eaf3" strokeDasharray="4 5"/><text x="48" y={yy + 4} textAnchor="end" fontSize="10" fill="#718096">{new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value)}</text></g>; })}
                <line x1="54" x2={width - 12} y1={zeroY} y2={zeroY} stroke="#cbd5e1"/>
                {groupedActivity.map((point, index) => {
                  const center = 54 + index * groupWidth + groupWidth / 2;
                  const values = [point.invoiceValuePaise / 100, point.costsPaise / 100, point.profitPaise / 100];
                  const colors = ["#2864ed", "#f6a65d", "#12a150"];
                  const label = chartGrouping === "monthly" ? point.key : new Date(`${point.key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: chartGrouping === "weekly" ? "short" : "numeric" });
                  return <g key={point.key}>{values.map((value, bar) => { const yy = y(value); const height = Math.max(1, Math.abs(zeroY - yy)); return <rect key={bar} x={center + (bar - 1) * (barWidth + 3) - barWidth / 2} y={Math.min(yy, zeroY)} width={barWidth} height={height} rx="3" fill={colors[bar]}><title>{`${point.key} · ${["Invoice value", "Accrued costs", "Invoice value less accrued costs"][bar]}: ${formatPaise(Math.round(value * 100))}`}</title></rect>; })}<text x={center} y="292" textAnchor="middle" fontSize="10" fill="#526182">{label}</text></g>;
                })}
                <g transform={`translate(${Math.max(190, width / 2 - 140)} 318)`}><circle cx="0" cy="0" r="5" fill="#2864ed"/><text x="9" y="4" fontSize="11" fill="#526182">Invoice value</text><circle cx="105" cy="0" r="5" fill="#f6a65d"/><text x="114" y="4" fontSize="11" fill="#526182">Accrued costs</text><circle cx="225" cy="0" r="5" fill="#12a150"/><text x="234" y="4" fontSize="11" fill="#526182">Contribution</text></g>
              </>;
            })()}
          </svg></div>}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0B1F40]">Collections by payment method</h2>
          <p className="mt-1 text-xs text-slate-500">Actual receipts in the selected period</p>
          {(() => { const bank = fin.paymentMethodsBreakdown.bankPaise + fin.paymentMethodsBreakdown.upiPaise; const cash = fin.paymentMethodsBreakdown.cashPaise; const total = bank + cash; const pct = total ? bank / total * 100 : 0; const ring = total ? `conic-gradient(#2864ed ${pct}%, #22a66a ${pct}% 100%)` : "conic-gradient(#d7dee8 0 100%)"; return <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row sm:justify-around"><div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: ring }}><div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center"><div><strong className="block text-lg tabular-nums text-[#101b3d]">{formatPaise(total)}</strong><span className="text-xs text-slate-500">{total ? "Collected" : "No collections"}</span></div></div></div><div className="w-full max-w-xs space-y-3 text-xs"><div className="flex items-center justify-between"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-blue-600"/>Bank Transfer / UPI</span><strong className="tabular-nums">{formatPaise(bank)} {total ? `· ${Math.round(pct)}%` : ""}</strong></div><div className="flex items-center justify-between"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-emerald-600"/>Cash</span><strong className="tabular-nums">{formatPaise(cash)} {total ? `· ${100 - Math.round(pct)}%` : ""}</strong></div><div className="border-t border-slate-100 pt-2 text-slate-500">Other recorded methods: {formatPaise(fin.paymentMethodsBreakdown.cardPaise + fin.paymentMethodsBreakdown.chequePaise)}</div></div></div>; })()}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0B1F40]">Expense distribution</h2>
          <p className="mt-1 text-xs text-slate-500">Accrued costs for the selected period; payment settlements are not counted again.</p>
          {(() => {
            const rows = data.expenseBreakdown;
            const total = rows.reduce((sum, row) => sum + row.amountPaise, 0);
            const maximum = Math.max(1, ...rows.map((row) => row.amountPaise));
            return rows.length === 0 ? <div className="mt-3 rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">No costs recorded in this period.</div> : <div className="mt-4 space-y-3">{rows.map((row, index) => <div key={row.category}>
              <div className="mb-1 flex items-center justify-between gap-3 text-xs"><span className="text-slate-600">{displayLabel(row.category)}</span><strong className="shrink-0 tabular-nums text-slate-800">{formatPaise(row.amountPaise)} <span className="font-normal text-slate-500">· {total ? Math.round(row.amountPaise / total * 100) : 0}%</span></strong></div>
              <div className="h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${["bg-orange-500", "bg-violet-500", "bg-emerald-600", "bg-blue-600"][index % 4]}`} style={{ width: `${Math.max(row.amountPaise ? 2 : 0, row.amountPaise / maximum * 100)}%` }} /></div>
            </div>)}</div>;
          })()}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0B1F40]">Collections trend</h2>
          <p className="mt-1 text-xs text-slate-500">Actual receipts grouped by {chartGrouping} for the selected period</p>
          {groupedActivity.length === 0 || groupedActivity.every((point) => point.collectionsPaise === 0) ? <div className="flex min-h-[90px] items-center gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600"><span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-slate-200 text-slate-600"><Banknote size={17} /></span><span><strong className="block text-slate-800">No collections during this period</strong><span className="text-xs text-slate-500">Select a wider date range to view historical receipts.</span></span></div> : <div className="overflow-x-auto"><svg role="img" aria-label={`Collections trend by ${chartGrouping}`} viewBox={`0 0 ${Math.max(760, groupedActivity.length * 74 + 70)} 190`} className="h-48 min-w-full" style={{ width: `${Math.max(760, groupedActivity.length * 74 + 70)}px` }}>
            {(() => { const width = Math.max(760, groupedActivity.length * 74 + 70), top = 18, bottom = 145, max = Math.max(1, ...groupedActivity.map((point) => point.collectionsPaise)); const points = groupedActivity.map((point, index) => ({ x: 54 + index * ((width - 70) / Math.max(1, groupedActivity.length - 1)), y: bottom - point.collectionsPaise / max * (bottom - top), point })); const path = points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" "); return <><line x1="54" x2={width - 12} y1={bottom} y2={bottom} stroke="#dfe6f2"/><path d={path} fill="none" stroke="#2864ed" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>{points.map(({ x, y, point }) => <g key={point.key}><circle cx={x} cy={y} r="4" fill="#2864ed" stroke="white" strokeWidth="2"><title>{`${point.key}: ${formatPaise(point.collectionsPaise)}`}</title></circle><text x={x} y="168" textAnchor="middle" fontSize="9" fill="#526182">{point.key.slice(chartGrouping === "monthly" ? 5 : 0, chartGrouping === "monthly" ? 7 : 10)}</text></g>)}</>; })()}
          </svg></div>}
        </section>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div><h3 className="text-sm font-bold text-[#0B1F40]">Division comparison</h3><p className="mt-1 text-[11px] text-slate-500">Invoice value, accrued costs and contribution for the selected period.</p></div>
          {(() => { const rows = [{ name: "Web Development", data: webDev }, { name: "Digital Marketing", data: digitalMkt }]; const values = rows.flatMap(({ data: value }) => value ? [value.totalInvoicedPaise, value.totalExpensesPaise + value.totalPayrollAccruedPaise + value.totalReferralAccruedPaise, value.netProfitPaise] : [0]); const max = Math.max(1, ...values); const metrics = [{ label: "Invoice value", color: "bg-blue-600", amount: (value: NonNullable<typeof webDev>) => value.totalInvoicedPaise }, { label: "Accrued costs", color: "bg-orange-500", amount: (value: NonNullable<typeof webDev>) => value.totalExpensesPaise + value.totalPayrollAccruedPaise + value.totalReferralAccruedPaise }, { label: "Contribution", color: "bg-emerald-600", amount: (value: NonNullable<typeof webDev>) => value.netProfitPaise }]; return <div className="space-y-4">{rows.map(({ name, data: value }) => <div key={name}><p className="mb-2 text-xs font-semibold text-slate-700">{name}</p><div className="space-y-2 text-[11px]">{metrics.map((metric) => { const amount = value ? metric.amount(value) : 0; return <div key={metric.label} className="grid grid-cols-[82px_minmax(40px,1fr)_auto] items-center gap-2"><span className="text-slate-500">{metric.label}</span><div className="h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${metric.color}`} style={{ width: `${Math.max(amount > 0 ? 2 : 0, Math.abs(amount) / max * 100)}%` }} /></div><strong className={`tabular-nums ${amount < 0 ? "text-rose-700" : "text-slate-800"}`}>{value ? formatPaise(amount) : "—"}</strong></div>; })}</div></div>)}</div>; })()}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#0B1F40]">Receivable Aging</h3>
          <p className="mb-3 text-[11px] text-slate-500">Outstanding receivables by age of open invoice, as of today.</p>
          <div className="mb-3 grid grid-cols-2 gap-3 text-xs"><div><span className="text-slate-500">Total open</span><strong className="mt-0.5 block text-base tabular-nums">{aging ? formatPaise(aging.totalOutstandingPaise) : "—"}</strong></div><div><span className="text-slate-500">Overdue</span><strong className="mt-0.5 block text-base tabular-nums text-orange-700">{aging ? formatPaise(aging.bucket31to60Paise + aging.bucket61to90Paise + aging.bucket90PlusPaise) : "—"}</strong></div></div>
          <div className="space-y-2 text-xs">{[["0–30 days", aging?.bucket0to30Paise || 0, "bg-blue-500"], ["31–60 days", aging?.bucket31to60Paise || 0, "bg-amber-500"], ["61–90 days", aging?.bucket61to90Paise || 0, "bg-orange-500"], ["90+ days", aging?.bucket90PlusPaise || 0, "bg-rose-600"]].map(([label, amount, color]) => { const value = Number(amount); const maximum = Math.max(1, aging?.totalOutstandingPaise || 0); return <div key={String(label)}><div className="mb-1 flex justify-between gap-2"><span className="text-slate-600">{label}</span><strong className="tabular-nums">{aging ? formatPaise(value) : "—"}</strong></div><div className="h-1.5 rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${value / maximum * 100}%` }} /></div></div>; })}</div>
        </div>

        {/* Payroll, Costs & Client Funds Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 lg:col-span-2">
          <h3 className="text-sm font-bold text-[#0B1F40]">Payroll &amp; Referral Liabilities</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Payroll Accrued</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                {formatPaise(fin.totalPayrollAccruedPaise)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Worker Liability</span>
              <span className="font-mono font-bold text-rose-700">
                {formatPaise(fin.outstandingWorkerLiabilityPaise)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Referrals Accrued</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                {formatPaise(fin.totalReferralAccruedPaise)}
              </span>
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-[11px] text-slate-700">Contribution for the selected period: invoice value {formatPaise(fin.totalInvoicedPaise)} − expenses {formatPaise(fin.totalExpensesPaise)} − payroll accrued {formatPaise(fin.totalPayrollAccruedPaise)} − referral commissions accrued {formatPaise(fin.totalReferralAccruedPaise)} = <strong className={fin.netProfitPaise < 0 ? "text-rose-700" : "text-slate-900"}>{formatPaise(fin.netProfitPaise)}</strong>. Receivables above are a current as-of balance, not period activity.</p>
        </div>
      </div>}

      {activeView === "cash" && fin && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ["Bank Transfer / UPI", fin.bankInflowPaise, fin.bankOutflowPaise, fin.bankNetMovementPaise, "bg-[#eef4ff]", "text-[#155dfc]"],
            ["Cash", fin.cashInflowPaise, fin.cashOutflowPaise, fin.cashNetMovementPaise, "bg-[#effaf4]", "text-[#0e9f55]"],
            ["Combined Net Movement", fin.bankInflowPaise + fin.cashInflowPaise, fin.bankOutflowPaise + fin.cashOutflowPaise, fin.combinedNetMovementPaise, "bg-[#f1f5ff]", "text-[#155dfc]"],
          ].map(([label, received, paid, net, surface, accent]) => (
            <div key={String(label)} className={"rounded-xl border border-slate-200 p-4 " + surface}>
              <p className={"text-xs font-semibold " + accent}>{label}</p>
              <p className="mt-3 text-2xl font-extrabold tabular-nums text-[#101b3d]">{formatPaise(Number(net))}</p>
              <div className="mt-3 space-y-1 text-xs text-slate-600">
                <div className="flex justify-between"><span>Received</span><strong className="text-emerald-700">{formatPaise(Number(received))}</strong></div>
                <div className="flex justify-between"><span>Paid out</span><strong className="text-rose-700">{formatPaise(Number(paid))}</strong></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeView === "ageing" && aging && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-[#0B1F40]">Outstanding receivables</h3><strong className="text-lg tabular-nums">{formatPaise(aging.totalOutstandingPaise)}</strong></div>
          <div className="space-y-3 text-xs">
            {[["0–30 days", aging.bucket0to30Paise, "bg-blue-500"], ["31–60 days", aging.bucket31to60Paise, "bg-amber-400"], ["61–90 days", aging.bucket61to90Paise, "bg-orange-500"], ["Over 90 days", aging.bucket90PlusPaise, "bg-rose-600"]].map(([label, value, color]) => {
              const pct = aging.totalOutstandingPaise ? Math.round(Number(value) / aging.totalOutstandingPaise * 100) : 0;
              return <div key={String(label)}><div className="mb-1 flex justify-between"><span className="text-slate-600">{label}</span><strong>{formatPaise(Number(value))}</strong></div><div className="h-1.5 rounded-full bg-slate-100"><div className={"h-full rounded-full " + color} style={{ width: String(pct) + "%" }} /></div></div>;
            })}
          </div>
        </div>
      )}

      {activeView === "reports" && <Section83ReportExplorer division={division} />}

      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => loadReports(division)}
      />
    </AdminModulePage>
  );
}
