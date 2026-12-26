"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  BriefcaseBusiness,
  Calendar,
  CreditCard,
  FileText,
  Megaphone,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { formatPaise } from "@/types/admin";
import type { MfaGuardFailure } from "@/lib/auth/mfa-result";
import {
  getDetailedReportDataset,
  type DetailedReportDataset,
  type ReportKind,
  type ReportPeriod,
} from "@/lib/data/detailed-reports";

const REPORT_TILES: {
  value: ReportKind;
  label: string;
  tileClass: string;
  icon: React.ReactNode;
}[] = [
  { value: "REVENUE_COLLECTION", label: "Revenue & Collections", tileClass: "bg-[#eaf0ff] text-[#155dfc] border-[#cfe0ff]", icon: <TrendingUp size={16} /> },
  { value: "PROFIT_LOSS", label: "Profit & Loss", tileClass: "bg-[#e6f6ed] text-[#16804a] border-[#c2ebd5]", icon: <BarChart3 size={16} /> },
  { value: "GST", label: "GST & Non-GST", tileClass: "bg-[#efeaff] text-[#6d28d9] border-[#dcd0ff]", icon: <FileText size={16} /> },
  { value: "ADVANCES", label: "Advance Orders", tileClass: "bg-[#fff1d7] text-[#a86608] border-[#f9dfb0]", icon: <Wallet size={16} /> },
  { value: "CREDIT_AGEING", label: "Credit & Receivables", tileClass: "bg-[#fde8eb] text-[#c82d4c] border-[#f9cbd2]", icon: <CreditCard size={16} /> },
  { value: "EMI", label: "EMI Plans", tileClass: "bg-[#eaf0ff] text-[#155dfc] border-[#cfe0ff]", icon: <Calendar size={16} /> },
  { value: "EXPENSES_BUDGET", label: "Expenses & Budgets", tileClass: "bg-[#fce9d9] text-[#c84d09] border-[#f8d3b3]", icon: <Receipt size={16} /> },
  { value: "REFUNDS", label: "Refunds", tileClass: "bg-[#fde8eb] text-[#c82d4c] border-[#f9cbd2]", icon: <RotateCcw size={16} /> },
  { value: "WORKER_PAY", label: "Worker Compensation", tileClass: "bg-[#efeaff] text-[#6d28d9] border-[#dcd0ff]", icon: <Users size={16} /> },
  { value: "REFERRALS", label: "Referral Commissions", tileClass: "bg-[#e6f6ed] text-[#16804a] border-[#c2ebd5]", icon: <Share2 size={16} /> },
  { value: "CLIENT_SPEND", label: "Client Ad Spend", tileClass: "bg-[#fff1d7] text-[#a86608] border-[#f9dfb0]", icon: <Megaphone size={16} /> },
  { value: "CUSTOMER_PROFITABILITY", label: "Customer & Service Profitability", tileClass: "bg-[#eaf0ff] text-[#155dfc] border-[#cfe0ff]", icon: <BriefcaseBusiness size={16} /> },
];

const SUMMARY_TONE: Record<string, string> = {
  blue: "bg-[#eaf0ff] text-[#155dfc]",
  mint: "bg-[#e6f6ed] text-[#16804a]",
  coral: "bg-[#fde8eb] text-[#c82d4c]",
  amber: "bg-[#fff1d7] text-[#a86608]",
  violet: "bg-[#efeaff] text-[#6d28d9]",
  slate: "bg-slate-100 text-slate-700",
};

const BAR_FILL: Record<string, string> = {
  blue: "#155dfc",
  mint: "#16a34a",
  coral: "#ff756d",
  amber: "#f59e0b",
  violet: "#7868e6",
  slate: "#64748b",
};

export function Section83ReportExplorer({
  division,
  onMfaRequired,
}: {
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  onMfaRequired?: (failure: MfaGuardFailure) => void;
}) {
  const [reportKind, setReportKind] = useState<ReportKind>("PROFIT_LOSS");
  const [period, setPeriod] = useState<ReportPeriod>("MONTHLY");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dataset, setDataset] = useState<DetailedReportDataset | null>(null);
  const [rowSearch, setRowSearch] = useState("");
  const [page, setPage] = useState(1);
  const seqRef = useRef(0);

  const invalidCustom = period === "CUSTOM" && Boolean(fromDate && toDate && fromDate > toDate);

  const load = useCallback(async () => {
    if (invalidCustom) return;
    const seq = ++seqRef.current;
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
      if (seq !== seqRef.current) return;
      if (!res.ok) {
        if (onMfaRequired) {
          onMfaRequired(res);
        } else {
          setDataset(null);
          setErr(res.code === "MFA_ENROLLMENT_REQUIRED"
            ? "Set up authenticator verification in Security & MFA to access this report."
            : "Verify your authenticator to access this report.");
        }
        return;
      }
      setDataset(res.data);
    } catch (e) {
      if (seq !== seqRef.current) return;
      const msg = e instanceof Error ? e.message : "Failed to load report.";
      setDataset(null);
      setErr(msg);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [reportKind, division, period, fromDate, toDate, invalidCustom, onMfaRequired]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [reportKind, division, period, fromDate, toDate, rowSearch]);

  const filteredRows = useMemo(() => {
    if (!dataset) return [];
    const q = rowSearch.trim().toLowerCase();
    if (!q) return dataset.rows;
    return dataset.rows.filter((r) => r.join(" ").toLowerCase().includes(q));
  }, [dataset, rowSearch]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(totalPages, page);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExport = async (format: ReportFormat) => {
    if (!dataset || loading) return;
    const exportRows: (string | number)[][] = [
      ["Report", dataset.title],
      ["Business Division", dataset.division],
      [dataset.isAsOf ? "As-Of Date" : "Reporting Period", dataset.isAsOf ? dataset.period.to : `${dataset.period.from} to ${dataset.period.to}`],
      ["Monetary Unit", "INR"],
      [],
      ["Summary Metric", "Value"],
      ...dataset.summary.map((s) => [s.label, s.displayText ?? (s.amountPaise / 100).toFixed(2)]),
      [],
      dataset.columns,
      ...filteredRows,
    ];
    await downloadReport(`cenexa-${reportKind.toLowerCase()}-${division.toLowerCase()}`, exportRows, format);
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* 12-Tile Detailed Report Navigation Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F40]">Detailed Reports</h2>
            <p className="text-xs text-slate-500">Select any of the 12 report categories to load its independent workspace.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Reporting Period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as ReportPeriod)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="DAILY">Today (Daily)</option>
              <option value="WEEKLY">Last 7 Days (Weekly)</option>
              <option value="MONTHLY">This Month (Monthly)</option>
              <option value="QUARTERLY">This Quarter</option>
              <option value="YEARLY">This Year</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
            {period === "CUSTOM" && (
              <div className="flex flex-wrap gap-2">
                <input aria-label="Report from date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
                <input aria-label="Report to date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs" />
              </div>
            )}
          </div>
        </div>

        {invalidCustom && <p role="alert" className="mb-3 text-xs font-medium text-rose-700">To date must be on or after From date.</p>}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {REPORT_TILES.map((tile) => {
            const active = reportKind === tile.value;
            return (
              <button
                key={tile.value}
                type="button"
                onClick={() => setReportKind(tile.value)}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${tile.tileClass} ${
                  active ? "ring-2 ring-[#155dfc] shadow-xs" : "opacity-85 hover:opacity-100"
                }`}
              >
                <span className="shrink-0">{tile.icon}</span>
                <span className="truncate">{tile.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Report Analytical Workspace */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0B1F40]">{dataset?.title || "Report Workspace"}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {dataset?.subtitle || "Loading selected report workspace…"}
              {dataset && (
                <span className="ml-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {dataset.isAsOf ? `As of ${dataset.period.to}` : `${dataset.period.from} to ${dataset.period.to}`}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Printer size={13} /> Print
            </button>
            <ReportExportControls disabled={!dataset || loading} label="Export report" onExport={handleExport} />
          </div>
        </div>

        {err && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
            <span>{err}</span>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        )}

        {loading && <div className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">Loading report dataset…</div>}

        {dataset && !loading && (
          <>
            {/* Report KPI Cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {dataset.summary.map((s) => (
                <div key={s.label} className={`rounded-xl p-3.5 ${SUMMARY_TONE[s.tone || "slate"]}`}>
                  <span className="text-xs font-medium opacity-85 block">{s.label}</span>
                  <strong className="mt-1 block text-lg font-bold tabular-nums text-[#0B1F40]">
                    {s.displayText ?? formatPaise(s.amountPaise)}
                  </strong>
                </div>
              ))}
            </div>

            {/* Report Chart (Waterfall for P&L, Bars for all others) */}
            {dataset.chartSeries.length > 0 && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <h4 className="text-xs font-bold text-[#0B1F40]">{dataset.chartTitle}</h4>
                <div className="mt-3 overflow-x-auto">
                  {dataset.chartType === "waterfall" ? (
                    <svg
                      role="img"
                      aria-label={dataset.chartTitle}
                      viewBox={`0 0 ${Math.max(540, dataset.chartSeries.length * 110 + 70)} 220`}
                      className="h-52 w-full min-w-[460px]"
                    >
                      {(() => {
                        const w = Math.max(540, dataset.chartSeries.length * 110 + 70);
                        const top = 26,
                          bottom = 182;
                        const values = dataset.chartSeries.flatMap((p) => {
                          const base = p.isWaterfallBase ?? 0;
                          return [base, base + p.amountPaise];
                        });
                        const minV = Math.min(0, ...values);
                        const maxV = Math.max(1, ...values);
                        const y = (v: number) => top + ((maxV - v) / (maxV - minV || 1)) * (bottom - top);
                        const slot = (w - 70) / dataset.chartSeries.length;
                        const bw = Math.min(54, slot * 0.56);
                        return (
                          <>
                            {[0, 1, 2, 3].map((i) => {
                              const v = minV + ((maxV - minV) * (3 - i)) / 3;
                              const yy = y(v);
                              return (
                                <g key={i}>
                                  <line x1="54" x2={w - 14} y1={yy} y2={yy} stroke="#e2e8f0" strokeDasharray="3 4" />
                                  <text x="48" y={yy + 3} textAnchor="end" fontSize="9" fill="#64748b">
                                    {new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v / 100)}
                                  </text>
                                </g>
                              );
                            })}
                            {dataset.chartSeries.map((pt, i) => {
                              const base = pt.isWaterfallBase ?? 0;
                              const end = base + pt.amountPaise;
                              const y1 = y(base);
                              const y2 = y(end);
                              const rectY = Math.min(y1, y2);
                              const rectH = Math.max(3, Math.abs(y2 - y1));
                              const x = 60 + i * slot + (slot - bw) / 2;
                              const nextPt = dataset.chartSeries[i + 1];
                              const nextX = 60 + (i + 1) * slot + (slot - bw) / 2;
                              return (
                                <g key={pt.label}>
                                  <rect x={x} y={rectY} width={bw} height={rectH} rx="5" fill={BAR_FILL[pt.tone]}>
                                    <title>{`${pt.label}: ${formatPaise(pt.amountPaise)}`}</title>
                                  </rect>
                                  <text x={x + bw / 2} y={Math.max(14, rectY - 6)} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0B1F40">
                                    {formatPaise(pt.amountPaise)}
                                  </text>
                                  <text x={x + bw / 2} y="202" textAnchor="middle" fontSize="10" fill="#475569">
                                    {pt.label}
                                  </text>
                                  {nextPt && (
                                    <line x1={x + bw} x2={nextX} y1={y2} y2={y2} stroke="#94a3b8" strokeDasharray="4 4" />
                                  )}
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  ) : (
                    <div className="space-y-2.5">
                      {dataset.chartSeries.map((pt) => {
                        const max = Math.max(1, ...dataset.chartSeries.map((x) => Math.abs(x.amountPaise)));
                        const pct = Math.min(100, (Math.abs(pt.amountPaise) / max) * 100);
                        return (
                          <div key={pt.label} className="text-xs">
                            <div className="mb-1 flex justify-between gap-2">
                              <span className="truncate font-medium text-slate-700">{pt.label}</span>
                              <strong className="shrink-0 tabular-nums text-[#0B1F40]">{formatPaise(pt.amountPaise)}</strong>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200/70">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${pt.amountPaise !== 0 ? Math.max(3, pct) : 0}%`, backgroundColor: BAR_FILL[pt.tone] }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Search & Paginated Detail Table */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-xs text-slate-500">Showing {pagedRows.length} of {filteredRows.length} detailed rows</p>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={rowSearch}
                  onChange={(e) => setRowSearch(e.target.value)}
                  placeholder="Filter rows…"
                  className="h-8 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    {dataset.columns.map((c) => (
                      <th key={c} className="py-2 pr-3 font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td colSpan={dataset.columns.length} className="py-6 text-center text-slate-400">
                        No records in selected period ({dataset.period.from} to {dataset.period.to}).
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row, idx) => (
                      <tr key={idx} className="border-b border-slate-100 last:border-0">
                        {row.map((cell, ci) => (
                          <td key={ci} className="py-2 pr-3 text-slate-700 font-mono text-[11px] whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>Page {safePage} of {totalPages}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
