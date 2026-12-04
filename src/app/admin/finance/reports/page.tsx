"use client";

import { useEffect, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise } from "@/types/admin";
import { getFinancialReportsData } from "@/lib/data/dashboard-metrics";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import { Section83ReportExplorer } from "@/components/admin/reports/section83-report-explorer";
import { Download, Lock } from "lucide-react";

export default function ReportsPage() {
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [data, setData] = useState<Awaited<ReturnType<typeof getFinancialReportsData>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showMfaDialog, setShowMfaDialog] = useState(false);

  const loadReports = async (div: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") => {
    setError(null);
    setMfaRequired(false);
    try {
      const res = await getFinancialReportsData(div);
      setData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load reports.";
      if (msg.includes("MFA_STEP_UP_REQUIRED")) {
        setMfaRequired(true);
        setShowMfaDialog(true);
      } else {
        setError(msg);
      }
    }
  };

  useEffect(() => {
    loadReports(division);
  }, [division]);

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
      ["Client-Held Ad Funds (Non-Revenue)", (fin.clientHeldFundsPaise / 100).toFixed(2)],
      ["Recoverable Client Expenditure", (fin.recoverableSpendPaise / 100).toFixed(2)],
      ["Net Position (P&L)", (fin.netProfitPaise / 100).toFixed(2)],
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
      title="Financial analytics & P&L reports"
      description="Live database-derived Profit & Loss summaries, collections, outstanding receivables, and division performance."
      badge="FINANCE / REPORTS"
      stats={[
        { label: "Total Invoiced", value: fin ? formatPaise(fin.totalInvoicedPaise) : "₹0" },
        { label: "Collections", value: fin ? formatPaise(fin.totalCollectedPaise) : "₹0" },
        { label: "Expenses", value: fin ? formatPaise(fin.totalExpensesPaise) : "₹0" },
        { label: "Net Position", value: fin ? formatPaise(fin.netProfitPaise) : "₹0" },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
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
              {div === "COMBINED" ? "Combined Agency" : div === "WEB_DEV" ? "Web Development" : "Digital Marketing"}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!data || mfaRequired}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Download size={14} />
          <span>Export Financial Summary CSV</span>
        </button>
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
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs mb-6">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F40]">Division Comparison</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Web Development</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                Invoiced: {webDev ? formatPaise(webDev.totalInvoicedPaise) : "₹0"} | Collected:{" "}
                {webDev ? formatPaise(webDev.totalCollectedPaise) : "₹0"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Digital Marketing</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                Invoiced: {digitalMkt ? formatPaise(digitalMkt.totalInvoicedPaise) : "₹0"} | Collected:{" "}
                {digitalMkt ? formatPaise(digitalMkt.totalCollectedPaise) : "₹0"}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F40]">Receivable Aging</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">0–30 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket0to30Paise) : "₹0"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">31–60 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket31to60Paise) : "₹0"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">61–90 Days</span>
              <span className="font-mono font-bold">{aging ? formatPaise(aging.bucket61to90Paise) : "₹0"}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">90+ Days</span>
              <span className="font-mono font-bold text-rose-600">
                {aging ? formatPaise(aging.bucket90PlusPaise) : "₹0"}
              </span>
            </div>
          </div>
        </div>

        {/* Payroll, Costs & Client Funds Summary */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 lg:col-span-2">
          <h3 className="text-sm font-bold text-[#0B1F40]">Payroll, Referrals &amp; Client Advertising Funds</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Payroll Accrued</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                {fin ? formatPaise(fin.totalPayrollAccruedPaise) : "₹0"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Worker Liability</span>
              <span className="font-mono font-bold text-rose-700">
                {fin ? formatPaise(fin.outstandingWorkerLiabilityPaise) : "₹0"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-500 block">Referrals Accrued</span>
              <span className="font-mono font-bold text-[#0B1F40]">
                {fin ? formatPaise(fin.totalReferralAccruedPaise) : "₹0"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-100">
              <span className="text-blue-800 block">Client-Held Funds</span>
              <span className="font-mono font-bold text-blue-900">
                {fin ? formatPaise(fin.clientHeldFundsPaise) : "₹0"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-100">
              <span className="text-amber-800 block">Recoverable Spend</span>
              <span className="font-mono font-bold text-amber-900">
                {fin ? formatPaise(fin.recoverableSpendPaise) : "₹0"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Section83ReportExplorer division={division} />

      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => loadReports(division)}
      />
    </AdminModulePage>
  );
}
