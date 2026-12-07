"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise } from "@/types/admin";
import { getFinancialReportsData } from "@/lib/data/dashboard-metrics";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import { Section83ReportExplorer } from "@/components/admin/reports/section83-report-explorer";
import { Download, Lock } from "lucide-react";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";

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

  const dateRange = useMemo(() => {
    try {
      return normalizeAdminDateRange(preset, new Date(), { from: fromDate, to: toDate });
    } catch {
      return { from: undefined, to: undefined };
    }
  }, [preset, fromDate, toDate]);

  const loadReports = async (div: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT", range = dateRange) => {
    setError(null);
    setMfaRequired(false);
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
  };

  useEffect(() => {
    const timer = window.setTimeout(() => loadReports(division, dateRange), 150);
    return () => window.clearTimeout(timer);
  }, [division, dateRange.from, dateRange.to]);

  const fin = data?.financial;
  const aging = data?.aging;
  const webDev = data?.divisionComparison.webDev;
  const digitalMkt = data?.divisionComparison.digitalMkt;

  const sanitizeCsvCell = (val: unknown): string => {
    const str = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    if (!fin || !aging || !webDev || !digitalMkt) return;
    const rows = [
      ["Metric", "Value (INR)"],
      ["Scope", division],
      ["Total Invoiced", (fin.totalInvoicedPaise / 100).toFixed(2)],
      ["Total Collected", (fin.totalCollectedPaise / 100).toFixed(2)],
      ["Outstanding Receivables", (fin.totalOutstandingPaise / 100).toFixed(2)],
      ["Total Refunds", (fin.totalRefundsPaise / 100).toFixed(2)],
      ["Operating Expenses (Allocated)", (fin.totalExpensesPaise / 100).toFixed(2)],
      ["Payroll Accrued", (fin.totalPayrollAccruedPaise / 100).toFixed(2)],
      ["Payroll Paid Out", (fin.totalPayrollPaidPaise / 100).toFixed(2)],
      ["Outstanding Worker Liability", (fin.outstandingWorkerLiabilityPaise / 100).toFixed(2)],
      ["Referral Commissions Accrued", (fin.totalReferralAccruedPaise / 100).toFixed(2)],
      ["Net Profit", (fin.netProfitPaise / 100).toFixed(2)],
      ["Web Dev Invoiced", (webDev.totalInvoicedPaise / 100).toFixed(2)],
      ["Web Dev Collected", (webDev.totalCollectedPaise / 100).toFixed(2)],
      ["Digital Mkt Invoiced", (digitalMkt.totalInvoicedPaise / 100).toFixed(2)],
      ["Digital Mkt Collected", (digitalMkt.totalCollectedPaise / 100).toFixed(2)],
      ["Aging 0-30 Days", (aging.bucket0to30Paise / 100).toFixed(2)],
      ["Aging 31-60 Days", (aging.bucket31to60Paise / 100).toFixed(2)],
      ["Aging 61-90 Days", (aging.bucket61to90Paise / 100).toFixed(2)],
      ["Aging 90+ Days", (aging.bucket90PlusPaise / 100).toFixed(2)],
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cenexa-financial-report-${division.toLowerCase()}-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminModulePage
      title="Analytics & Reports"
      description="Financial performance, collections and obligations"
      badge="FINANCE / REPORTS"
      stats={fin ? [
        { label: "Recognized Revenue", value: formatPaise(fin.recognizedRevenuePaise), description: "Invoice-basis revenue currently supported", tone: "blue" as const },
        { label: "Customer Collections", value: formatPaise(fin.actualGrossCollectionsPaise), description: "Actual receipts in selected period", tone: "green" as const },
        { label: "Outstanding Receivables", value: formatPaise(fin.totalOutstandingPaise), description: "Open customer balances", tone: "orange" as const },
        { label: "Net Profit", value: formatPaise(fin.netProfitPaise), description: "Revenue less recognized costs", tone: "purple" as const },
      ] : undefined}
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
          <option value="CUSTOM">Custom Range</option>
        </select>
        {preset === "CUSTOM" && <>
          <input aria-label="From date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
          <input aria-label="To date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
        </>}
        <button type="button" onClick={() => { setPreset("ALL"); setFromDate(""); setToDate(""); }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Clear</button>

        <button
          type="button"
          disabled={!data || mfaRequired || loading}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Download size={14} />
          <span>Export Financial Summary CSV</span>
        </button>
        </div>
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

      {activeView === "overview" && fin && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#0B1F40]">Division Comparison</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Web Development</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                Invoiced: {webDev ? formatPaise(webDev.totalInvoicedPaise) : "—"} | Collected:{" "}
                {webDev ? formatPaise(webDev.totalCollectedPaise) : "—"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Digital Marketing</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                Invoiced: {digitalMkt ? formatPaise(digitalMkt.totalInvoicedPaise) : "—"} | Collected:{" "}
                {digitalMkt ? formatPaise(digitalMkt.totalCollectedPaise) : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#0B1F40]">Receivable Aging</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">0–30 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket0to30Paise) : "—"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">31–60 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket31to60Paise) : "—"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">61–90 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket61to90Paise) : "—"}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">90+ Days</span>
              <span className="font-mono font-bold text-rose-600">
                {aging ? formatPaise(aging.bucket90PlusPaise) : "—"}
              </span>
            </div>
          </div>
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
