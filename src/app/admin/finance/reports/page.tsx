"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import Link from "next/link";
import { formatPaise } from "@/types/admin";
import { getFinancialReportsData, getFinancialReportsDataSafe } from "@/lib/data/dashboard-metrics";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import { Section83ReportExplorer } from "@/components/admin/reports/section83-report-explorer";
import { Lock } from "lucide-react";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { AnalyticsDepthPanels } from "@/components/admin/reports/analytics-depth-panels";
import { CashBankWorkspace } from "@/components/admin/reports/cash-bank-workspace";
import { ReceivablesWorkspace } from "@/components/admin/reports/receivables-workspace";
import { getDashboardCashAnalytics } from "@/lib/data/dashboard-cash-analytics";

export default function ReportsPage() {
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [data, setData] = useState<Awaited<ReturnType<typeof getFinancialReportsData>> | null>(null);
  const [cashData, setCashData] = useState<Awaited<ReturnType<typeof getDashboardCashAnalytics>> | null>(null);
  const [cashDivisions, setCashDivisions] = useState<{ web: Awaited<ReturnType<typeof getDashboardCashAnalytics>>; digital: Awaited<ReturnType<typeof getDashboardCashAnalytics>> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaEnrollmentRequired, setMfaEnrollmentRequired] = useState(false);
  const [showMfaDialog, setShowMfaDialog] = useState(false);
  const [preset, setPreset] = useState<AdminDatePreset>("THIS_MONTH");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<"overview" | "cash" | "ageing" | "profitability" | "customers" | "reports">("overview");
  const requestSequence = useRef(0);
  const handleMfaRequired = useCallback((requiresEnrollment = false) => {
    setMfaRequired(true);
    setMfaEnrollmentRequired(requiresEnrollment);
    setShowMfaDialog(!requiresEnrollment);
  }, []);

  const dateRange = useMemo(() => {
    try {
      return normalizeAdminDateRange(preset, new Date(), { from: fromDate, to: toDate });
    } catch {
      return { from: undefined, to: undefined };
    }
  }, [preset, fromDate, toDate]);
  const invalidDateRange = preset === "CUSTOM" && Boolean(fromDate && toDate && fromDate > toDate);

  const loadReports = useCallback(async (div: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT", range = dateRange) => {
    const requestId = ++requestSequence.current;
    setError(null);
    setMfaRequired(false);
    setMfaEnrollmentRequired(false);
    setCashData(null);
    setCashDivisions(null);
    setData(null);
    setLoading(true);
    try {
      const [reportResult, cash, webCash, digitalCash] = await Promise.all([getFinancialReportsDataSafe(div, range), getDashboardCashAnalytics({ division: div, from: range.from, to: range.to }), getDashboardCashAnalytics({ division: "WEB_DEV", from: range.from, to: range.to }), getDashboardCashAnalytics({ division: "DIGITAL_MKT", from: range.from, to: range.to })]);
      if (requestId !== requestSequence.current) return;
      if (!reportResult.ok) {
        setMfaRequired(true);
        setMfaEnrollmentRequired(reportResult.reason === "MFA_ENROLLMENT_REQUIRED");
        setShowMfaDialog(reportResult.reason === "MFA_STEP_UP_REQUIRED");
        return;
      }
      setData(reportResult.data);
      setCashData(cash);
      setCashDivisions({ web: webCash, digital: digitalCash });
    } catch (err) {
      if (requestId !== requestSequence.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load reports.";
      if (msg.includes("MFA_STEP_UP_REQUIRED") || msg.includes("MFA_ENROLLMENT_REQUIRED")) {
        const requiresEnrollment = msg.includes("MFA_ENROLLMENT_REQUIRED");
        setMfaRequired(true);
        setMfaEnrollmentRequired(requiresEnrollment);
        setShowMfaDialog(!requiresEnrollment);
      } else {
        const reference = `FIN-RPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        console.error("Financial reports request failed", { reference, error: err });
        setError(`We couldn't retrieve your financial information. Please try again. Reference: ${reference}`);
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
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
  const groupedActivity = useMemo(() => (cashData?.annualTrend || []).map((point) => ({
    key: point.key,
    invoiceValuePaise: point.invoiceCollectionsPaise + point.unallocatedProjectSettlementsPaise,
    collectionsPaise: point.invoiceCollectionsPaise + point.unallocatedProjectSettlementsPaise,
    costsPaise: point.expensesPaidPaise + point.payrollPaidPaise + point.contractorPaidPaise + point.otherPaidCostsPaise,
    profitPaise: point.netCashProfitPaise,
  })), [cashData]);

  const handleExportCsv = async (format: ReportFormat) => {
    if (!fin || !cashData || !aging || !webDev || !digitalMkt) return;
    const rows = [
      ["Metric", "Value (INR)"],
      ["Scope", division],
      ["Collected Revenue (cash-based)", cashData.taxInvoiceCollections.netReceivedPaise / 100],
      ["Advances Received", cashData.advances.receivedPaise / 100],
      ["Outstanding (as of)", cashData.outstanding.totalPaise / 100],
      ["Expenses Paid", cashData.expenses.paidPaise / 100],
      ["Net Cash Profit", cashData.cashProfit.netCashProfitPaise / 100],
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
              <p className="font-bold">{mfaEnrollmentRequired ? "Set up two-factor authentication" : "Confidential financial reports locked"}</p>
              <p className="text-[11px] opacity-80">
                {mfaEnrollmentRequired ? "Enroll an authenticator before viewing financial analytics." : "Verify your authenticator to access financial analytics."}
              </p>
            </div>
          </div>
          {mfaEnrollmentRequired ? (
            <Link href="/admin/system/security" className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold shrink-0">Set up MFA</Link>
          ) : (
            <button type="button" onClick={() => setShowMfaDialog(true)} className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold shrink-0 cursor-pointer">Verify MFA</button>
          )}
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
        {[['overview','Overview'],['cash','Cash & Bank'],['ageing','Outstanding'],['profitability','Expenses & Profit'],['customers','Customers & Divisions']].map(([key,label]) => <button key={key} type="button" onClick={() => setActiveView(key as typeof activeView)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${activeView === key ? 'bg-[#155dfc] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}
      </div>

      {activeView === "overview" && fin && <>
        <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { label: "Collected Revenue", value: formatPaise(cashData?.taxInvoiceCollections.netReceivedPaise || 0), note: "Invoice receipts, net of cash refunds", tone: "bg-[#e0eaff] text-[#155dfc]", view: "cash" as const },
            { label: "Advances Received", value: formatPaise(cashData?.advances.receivedPaise || 0), note: "Advance cash receipts", tone: "bg-[#e9e0fc] text-[#713bd1]", view: "cash" as const },
            { label: "Outstanding", value: formatPaise(cashData?.outstanding.totalPaise || 0), note: `Invoice balances as of ${cashData?.outstanding.asOfDate || "today"}`, tone: "bg-[#fff1d7] text-[#a86608]", view: "ageing" as const },
            { label: "Expenses Paid", value: formatPaise(cashData?.expenses.paidPaise || 0), note: "Actual paid expenses", tone: "bg-[#fce2e5] text-[#b42318]", view: "profitability" as const },
            { label: "Net Cash Profit", value: formatPaise(cashData?.cashProfit.netCashProfitPaise || 0), note: "Collections less actual cash costs", tone: "bg-[#dcf5e8] text-[#128347]", view: "profitability" as const },
          ].map((metric) => <button type="button" key={metric.label} onClick={() => setActiveView(metric.view)} className={`min-h-[88px] rounded-xl border border-slate-200/70 p-3 text-left transition hover:border-blue-200 ${metric.tone.split(" ")[0]}`}><span className="text-xs font-semibold text-slate-600">{metric.label}</span><div className="mt-1 text-xl font-bold leading-7 tracking-tight tabular-nums text-[#17233d]">{metric.value}</div><p className="mt-0.5 truncate text-[11px] text-slate-600">{metric.note}</p></button>)}
        </div>
        {false && <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:grid-cols-4">
          <div><p className="text-[11px] text-slate-500">Invoices raised</p><p className="mt-0.5 text-base font-semibold tabular-nums">{data?.invoiceCount ?? 0}</p></div>
          <div><p className="text-[11px] text-slate-500">Average invoice</p><p className="mt-0.5 text-base font-semibold tabular-nums">{data?.invoiceCount ? formatPaise(data!.averageInvoiceValuePaise) : formatPaise(0)}</p></div>
          <div><p className="text-[11px] text-slate-500">Refunds processed</p><p className="mt-0.5 text-base font-semibold tabular-nums">{formatPaise(fin!.totalRefundsPaise)}</p></div>
          <div><p className="text-[11px] text-slate-500">Profit margin</p><p className="mt-0.5 text-base font-semibold tabular-nums">{fin!.totalInvoicedPaise ? `${(fin!.netProfitPaise / fin!.totalInvoicedPaise * 100).toFixed(1)}%` : "—"}</p></div>
        </div>}
      </>}

      {activeView === "overview" && fin && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-sm font-bold text-[#0B1F40]">Cash-based financial performance</h2><p className="mt-1 text-xs text-slate-500">Twelve consecutive calendar months through the current month · INR.</p></div>
            <span className="text-xs text-slate-500">Rolling 12 months</span>
          </div>
          {groupedActivity.length === 0 ? <div className="grid min-h-64 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">Monthly cash activity is unavailable.</div> : <div className="overflow-x-auto"><svg role="img" aria-label="Twelve month cash revenue, paid costs and cash profit chart" viewBox={`0 0 ${Math.max(820, groupedActivity.length * 86 + 72)} 330`} className="h-[280px] w-full">
            {(() => {
              const width = Math.max(820, groupedActivity.length * 86 + 72), top = 20, bottom = 266, plotHeight = bottom - top;
              const min = Math.min(0, ...groupedActivity.map((point) => point.profitPaise / 100));
              const max = Math.max(1, ...groupedActivity.flatMap((point) => [point.invoiceValuePaise, point.costsPaise]).map((value) => value / 100));
              const y = (value: number) => top + (max - value) / (max - min || 1) * plotHeight;
              const zeroY = y(0), count = groupedActivity.length, groupWidth = (width - 64) / count, barWidth = Math.min(15, groupWidth / 5);
              return <>
                {[0, 1, 2, 3, 4].map((index) => { const value = min + (max - min) * (4 - index) / 4; const yy = y(value); return <g key={index}><line x1="54" x2={width - 12} y1={yy} y2={yy} stroke="#e5eaf3" strokeDasharray="4 5"/><text x="48" y={yy + 4} textAnchor="end" fontSize="10" fill="#718096">₹{new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value)}</text></g>; })}
                <line x1="54" x2={width - 12} y1={zeroY} y2={zeroY} stroke="#cbd5e1"/>
                {groupedActivity.map((point, index) => {
                  const center = 54 + index * groupWidth + groupWidth / 2;
                  const values = [point.collectionsPaise / 100, point.costsPaise / 100, point.profitPaise / 100];
                  const colors = ["#2864ed", "#54b77a", "#f1854b"];
                  const label = new Date(`${point.key}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
                  return <g key={point.key}>{values.map((value, bar) => { const yy = y(value); const height = Math.max(1, Math.abs(zeroY - yy)); return <rect key={bar} x={center + (bar - 1) * (barWidth + 3) - barWidth / 2} y={Math.min(yy, zeroY)} width={barWidth} height={height} rx="3" fill={colors[bar]}><title>{`${label} · ${["Eligible collected revenue", "Actual paid costs", "Net cash profit"][bar]}: ${formatPaise(Math.round(value * 100))}`}</title></rect>; })}<text x={center} y="292" textAnchor="middle" fontSize="10" fill="#526182">{label}</text></g>;
                })}
                <g transform={`translate(${Math.max(190, width / 2 - 165)} 318)`}><circle cx="0" cy="0" r="5" fill="#2864ed"/><text x="9" y="4" fontSize="11" fill="#526182">Collected revenue</text><circle cx="125" cy="0" r="5" fill="#54b77a"/><text x="134" y="4" fontSize="11" fill="#526182">Paid costs</text><circle cx="230" cy="0" r="5" fill="#f1854b"/><text x="239" y="4" fontSize="11" fill="#526182">Cash profit</text></g>
              </>;
            })()}
          </svg></div>}
        </section>
      </div>}

      {activeView === "overview" && cashData && <div className="mt-3 grid gap-3 xl:grid-cols-2">
        {division === "COMBINED" && cashDivisions && <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-bold text-[#0B1F40]">Division comparison</h2><p className="mt-1 text-xs text-slate-500">Eligible receipts and paid costs for the selected dates.</p><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead className="text-slate-500"><tr><th className="py-2">Division</th><th className="py-2 text-right">Collections</th><th className="py-2 text-right">Paid costs</th><th className="py-2 text-right">Cash profit</th></tr></thead><tbody>{[{ name: "Web Development", cash: cashDivisions.web }, { name: "Digital Marketing", cash: cashDivisions.digital }].map(({ name, cash }) => <tr key={name} className="border-t border-slate-100"><td className="py-2.5 font-semibold">{name}</td><td className="py-2.5 text-right tabular-nums">{formatPaise(cash.taxInvoiceCollections.netReceivedPaise + cash.cashProfit.unallocatedProjectSettlementsPaise)}</td><td className="py-2.5 text-right tabular-nums">{formatPaise(cash.cashProfit.totalPaidCostsPaise)}</td><td className={`py-2.5 text-right font-semibold tabular-nums ${cash.cashProfit.netCashProfitPaise < 0 ? "text-rose-700" : "text-emerald-700"}`}>{formatPaise(cash.cashProfit.netCashProfitPaise)}</td></tr>)}</tbody></table></div><p className="mt-2 text-[11px] text-slate-500">Shared paid expenses use the saved division allocation percentages.</p></section>}
        <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-bold text-[#0B1F40]">Receivable aging</h2><p className="mt-1 text-xs text-slate-500">Issued invoice balances as of {cashData.outstanding.asOfDate}; current invoices are separated from overdue balances.</p><div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3"><Metric label="Total outstanding" amount={cashData.outstanding.totalPaise}/><Metric label="Not yet due" amount={cashData.outstanding.notYetDuePaise}/><Metric label="Overdue" amount={cashData.outstanding.overduePaise}/><Metric label="1–30 days" amount={cashData.outstanding.overdue1To30Paise}/><Metric label="31–60 days" amount={cashData.outstanding.overdue31To60Paise}/><Metric label="61+ days" amount={cashData.outstanding.overdueOver60Paise}/></div></section>
      </div>}

      {activeView === "cash" && <CashBankWorkspace division={division} dateRange={dateRange} onMfaRequired={handleMfaRequired} />}

      {activeView === "ageing" && <ReceivablesWorkspace division={division} onMfaRequired={handleMfaRequired} />}

      {activeView === "profitability" && cashData && <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-bold text-[#0B1F40]">Paid costs &amp; cash profit</h2><p className="mt-1 text-xs text-slate-500">Actual cash adjustments in the selected period. Accrued but unpaid expenses are not included here.</p><div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Business expenses paid" amount={cashData.cashProfit.operatingExpensesPaidPaise}/><Metric label="Payroll paid" amount={cashData.cashProfit.payrollPaidPaise}/><Metric label="Contractor payouts" amount={cashData.cashProfit.contractorPaidPaise}/><Metric label="Other paid costs" amount={cashData.cashProfit.otherRelevantPaidCostsPaise}/></div><div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs"><div className="flex justify-between gap-3"><span>Eligible invoice collections</span><strong>{formatPaise(cashData.cashProfit.taxInvoiceReceivedPaise)}</strong></div><div className="mt-1 flex justify-between gap-3"><span>Project settlement receipts</span><strong>{formatPaise(cashData.cashProfit.unallocatedProjectSettlementsPaise)}</strong></div><div className="mt-1 flex justify-between gap-3"><span>Customer refunds</span><strong>−{formatPaise(cashData.cashProfit.customerRefundsPaise)}</strong></div><div className="mt-1 flex justify-between gap-3"><span>Eligible paid costs</span><strong>−{formatPaise(cashData.cashProfit.totalPaidCostsPaise)}</strong></div><div className="mt-2 flex justify-between gap-3 border-t border-slate-200 pt-2 text-sm font-bold"><span>Net cash profit</span><span>{formatPaise(cashData.cashProfit.netCashProfitPaise)}</span></div></div><p className="mt-3 text-[11px] text-slate-500">This is a cash-based management measure. Expense payment dates are not separately stored; expense dates are used where that is the available recorded date.</p></section>}
      {activeView === "customers" && data && <AnalyticsDepthPanels view="customers" data={data} />}

      {activeView === "reports" && <Section83ReportExplorer division={division} onMfaRequired={handleMfaRequired} />}

      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => loadReports(division)}
      />
    </AdminModulePage>
  );
}

function Metric({ label, amount }: { label: string; amount: number }) { return <div className="rounded-lg bg-slate-50 p-3"><span className="text-[11px] text-slate-500">{label}</span><strong className={`mt-1 block tabular-nums ${amount < 0 ? "text-rose-700" : "text-slate-900"}`}>{formatPaise(amount)}</strong></div>; }
