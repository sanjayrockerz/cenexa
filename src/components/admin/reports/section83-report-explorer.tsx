"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { formatPaise } from "@/types/admin";

import {
  getDetailedReportDataset,
  ReportKind,
  ReportPeriod,
} from "@/lib/data/detailed-reports";

const REPORT_OPTIONS: { value: ReportKind; label: string }[] = [
  { value: "GST", label: "GST & Non-GST (CGST / SGST / IGST)" },
  { value: "REVENUE_COLLECTION", label: "Revenue and Collection" },
  { value: "ADVANCES", label: "Advance Orders" },
  { value: "CREDIT_AGEING", label: "Receivables Ageing (0-30 / 31-60 / 61-90 / 90+)" },
  { value: "EMI", label: "EMI Plans & Instalments" },
  { value: "REFUNDS", label: "Refunds" },
  { value: "EXPENSES_BUDGET", label: "Expenses" },
  { value: "WORKER_PAY", label: "Worker Payroll (MFA Protected)" },
  { value: "REFERRALS", label: "Referral Commissions" },
  { value: "PROFIT_LOSS", label: "Profit & Loss" },
];

export function Section83ReportExplorer({
  division,
}: {
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
}) {
  const [reportKind, setReportKind] = useState<ReportKind>("GST");
  const [period, setPeriod] = useState<ReportPeriod>("MONTHLY");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dataset, setDataset] = useState<{
    title: string;
    period: { from: string; to: string };
    summary: { label: string; amountPaise: number }[];
    columns: string[];
    rows: string[][];
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await getDetailedReportDataset({
          reportKind,
          division,
          period,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        });
        if (active) setDataset(res);
      } catch (e) {
        if (active) {
          setDataset(null);
          setErr(e instanceof Error ? e.message : "Failed to load report.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reportKind, division, period, fromDate, toDate]);

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0B1F40]">Financial Reports (Section 8.3)</h3>
          <p className="text-xs text-slate-500">
            Review report data for the selected division and period.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Printer size={13} /> Print
          </button>
          <ReportExportControls disabled={!dataset || loading} label="Export loaded report" onExport={async (format) => { if (dataset) await downloadReport(`cenexa-${reportKind.toLowerCase()}-${division.toLowerCase()}`, [dataset.columns, ...dataset.rows], format); }} />
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Report Type</label>
          <select
            value={reportKind}
            onChange={(e) => setReportKind(e.target.value as ReportKind)}
            className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
          >
            {REPORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Reporting Period</label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReportPeriod)}
            className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
          >
            <option value="DAILY">Today (Daily)</option>
            <option value="WEEKLY">Last 7 Days (Weekly)</option>
            <option value="MONTHLY">This Month (Monthly)</option>
            <option value="QUARTERLY">Last Quarter</option>
            <option value="YEARLY">Last 12 Months (Yearly)</option>
            <option value="CUSTOM">Custom Range</option>
          </select>
        </div>
        {period === "CUSTOM" && (
          <div className="flex gap-2">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-xl border border-slate-200" />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-xl border border-slate-200" />
          </div>
        )}
      </div>

      {err && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{err}</div>}
      {loading && <div className="text-xs text-slate-400">Loading report dataset...</div>}

      {dataset && !loading && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {dataset.summary.map((s) => (
              <div key={s.label} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] text-slate-500 block">{s.label}</span>
                <strong className="text-sm font-mono text-[#0B1F40]">{formatPaise(s.amountPaise)}</strong>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-200">
                  {dataset.columns.map((c) => (
                    <th key={c} className="py-2 pr-3 font-semibold">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataset.rows.length === 0 ? (
                  <tr>
                    <td colSpan={dataset.columns.length} className="py-6 text-center text-slate-400">
                      No records in selected period ({dataset.period.from} to {dataset.period.to}).
                    </td>
                  </tr>
                ) : (
                  dataset.rows.map((r, idx) => (
                    <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/60">
                      {r.map((cell, ci) => (
                        <td key={ci} className="py-2 pr-3 font-medium text-slate-700">{cell}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
