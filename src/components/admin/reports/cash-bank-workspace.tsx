"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ExternalLink, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { formatPaise } from "@/types/admin";
import type { AdminDateRange } from "@/lib/admin-controls/date-range";
import {
  getCashBankWorkspaceData,
  type AnalyticsDivision,
  type CashBankWorkspaceData,
} from "@/lib/data/analytics-workspaces";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";

const card = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]";

export function CashBankWorkspace({
  division,
  dateRange,
  onMfaRequired,
}: {
  division: AnalyticsDivision;
  dateRange: AdminDateRange;
  onMfaRequired: (requiresEnrollment?: boolean) => void;
}) {
  const [data, setData] = useState<CashBankWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [grouping, setGrouping] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState<"ALL" | "INFLOW" | "OUTFLOW">("ALL");
  const [mode, setMode] = useState("ALL");
  const [page, setPage] = useState(1);
  const seqRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getCashBankWorkspaceData({
        division,
        dateRange,
        search,
        direction,
        mode,
        page,
        pageSize: 15,
      });
      if (seq !== seqRef.current) return;
      setData(res);
    } catch (err) {
      if (seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load Cash & Bank analytics.";
      if (msg.includes("MFA_STEP_UP_REQUIRED") || msg.includes("MFA_ENROLLMENT_REQUIRED")) {
        onMfaRequired(msg.includes("MFA_ENROLLMENT_REQUIRED"));
      } else {
        console.error("Cash & Bank analytics request failed", err);
        setData(null);
        setError("We couldn't retrieve your financial information. Please try again.");
      }
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [division, dateRange, search, direction, mode, page, onMfaRequired]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 120);
    return () => window.clearTimeout(t);
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [division, dateRange.from, dateRange.to, search, direction, mode]);

  const movementSeries = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { label: string; bankIn: number; bankOut: number; cashIn: number; cashOut: number; otherIn: number; otherOut: number }
    >();
    for (const pt of data.dailySeries) {
      const [y, m, d] = pt.date.split("-").map(Number);
      let key = pt.date;
      let label = pt.date;
      if (grouping === "monthly") {
        key = `${y}-${String(m).padStart(2, "0")}`;
        label = key;
      } else if (grouping === "weekly") {
        const dt = new Date(Date.UTC(y, m - 1, d));
        dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
        key = dt.toISOString().slice(0, 10);
        label = dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
      } else {
        label = new Date(`${pt.date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
      }
      const cur = map.get(key) || { label, bankIn: 0, bankOut: 0, cashIn: 0, cashOut: 0, otherIn: 0, otherOut: 0 };
      cur.bankIn += pt.bankInflowPaise;
      cur.bankOut += pt.bankOutflowPaise;
      cur.cashIn += pt.cashInflowPaise;
      cur.cashOut += pt.cashOutflowPaise;
      cur.otherIn += pt.otherInflowPaise;
      cur.otherOut += pt.otherOutflowPaise;
      map.set(key, cur);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v }));
  }, [data, grouping]);

  const handleExport = async (format: ReportFormat) => {
    if (!data || loading) return;
    const rows: (string | number)[][] = [
      ["Report", "Cash & Bank Movement"],
      ["Division", division],
      ["Period", `${dateRange.from || "All"} to ${dateRange.to || "All"}`],
      ["Monetary Unit", "INR"],
      ["Total Inflows (INR)", (data.summary.totalInflowPaise / 100).toFixed(2)],
      ["Total Outflows (INR)", (data.summary.totalOutflowPaise / 100).toFixed(2)],
      ["Bank/UPI Net Movement (INR)", (data.summary.bankNetPaise / 100).toFixed(2)],
      ["Cash Net Movement (INR)", (data.summary.cashNetPaise / 100).toFixed(2)],
      ["Combined Net Recorded Movement (INR)", (data.summary.combinedNetPaise / 100).toFixed(2)],
      [],
      ["Date", "Reference", "Party", "Direction", "Category", "Mode", "Division", "Amount (INR)"],
      ...data.register.items.map((r) => [
        r.date,
        r.reference,
        r.partyName,
        r.direction,
        r.category,
        r.paymentMode,
        r.division,
        (r.amountPaise / 100).toFixed(2),
      ]),
    ];
    await downloadReport(`cenexa-cash-bank-${division.toLowerCase()}`, rows, format);
  };

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between gap-3">
        <span>{error}</span>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white">
          <RefreshCw size={12} /> Retry
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Cash &amp; Bank analytics…</div>;
  }

  if (!data) return null;

  const s = data.summary;
  const donutColors = ["#155dfc", "#7c3aed", "#16a34a", "#f59e0b", "#64748b"];
  const methodTotal = data.methodDistribution.reduce((acc, m) => acc + m.amountPaise, 0);
  let gradientCursor = 0;
  const donutStops = data.methodDistribution.map((m, idx) => {
    const pct = methodTotal > 0 ? (m.amountPaise / methodTotal) * 100 : 0;
    const start = gradientCursor;
    gradientCursor += pct;
    return `${donutColors[idx % donutColors.length]} ${start.toFixed(2)}% ${gradientCursor.toFixed(2)}%`;
  });
  const donutBg = methodTotal > 0 ? `conic-gradient(${donutStops.join(", ")})` : "conic-gradient(#e2e8f0 0% 100%)";

  const compMax = Math.max(1, s.bankInflowPaise, s.bankOutflowPaise, s.cashInflowPaise, s.cashOutflowPaise);

  return (
    <div className="space-y-4 min-w-0">
      {/* CB-01: Summary KPI Cards + CB-12 Export */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F40]">Cash &amp; Bank Movement</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Recorded receipts, refunds and settled outflows in the selected period. Net recorded movement is not a verified bank account balance.
            </p>
          </div>
          <ReportExportControls disabled={loading || !data} onExport={handleExport} label="Export Cash & Bank" />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-[#eaf0ff] p-3.5 text-[#155dfc]">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <ArrowDownLeft size={14} /> Total inflows
            </div>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.totalInflowPaise)}</p>
          </div>
          <div className="rounded-xl bg-[#fde8eb] p-3.5 text-[#c82d4c]">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <ArrowUpRight size={14} /> Total outflows
            </div>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.totalOutflowPaise)}</p>
          </div>
          <div className="rounded-xl bg-[#e6f6ed] p-3.5 text-[#16804a]">
            <div className="text-xs font-semibold">Bank / UPI net movement</div>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.bankNetPaise)}</p>
            <p className="mt-0.5 text-[11px] opacity-80">In {formatPaise(s.bankInflowPaise)} · Out {formatPaise(s.bankOutflowPaise)}</p>
          </div>
          <div className="rounded-xl bg-[#fff1d7] p-3.5 text-[#a86608]">
            <div className="text-xs font-semibold">Cash net movement</div>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.cashNetPaise)}</p>
            <p className="mt-0.5 text-[11px] opacity-80">In {formatPaise(s.cashInflowPaise)} · Out {formatPaise(s.cashOutflowPaise)}</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-xl bg-[#155dfc] px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-medium text-blue-100">Combined net recorded movement (includes Card/Cheque: {formatPaise(s.otherInflowPaise - s.otherOutflowPaise)})</span>
            <p className="text-xl font-bold tabular-nums">{formatPaise(s.combinedNetPaise)}</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">Recorded ledger movement</span>
        </div>
      </section>

      {/* CB-03 & CB-02: Bank vs Cash Comparison + Payment Method Distribution Donut */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Payment method comparison</h3>
          <p className="mt-0.5 text-xs text-slate-500">Bank / UPI vs Cash received and paid out</p>
          <div className="mt-4 grid grid-cols-2 gap-6 pt-2">
            {[
              { label: "Bank / UPI", inflow: s.bankInflowPaise, outflow: s.bankOutflowPaise },
              { label: "Cash", inflow: s.cashInflowPaise, outflow: s.cashOutflowPaise },
            ].map((group) => (
              <div key={group.label} className="space-y-2">
                <div className="flex h-40 items-end justify-center gap-3 rounded-lg bg-slate-50/70 px-4 pt-4 pb-2 border border-slate-100">
                  <div className="flex flex-col items-center gap-1 w-12">
                    <span className="text-[10px] font-semibold tabular-nums text-slate-600">{formatPaise(group.inflow)}</span>
                    <div
                      className="w-full rounded-t-md bg-[#29c7a0] transition-all"
                      style={{ height: `${Math.max(group.inflow > 0 ? 6 : 2, (group.inflow / compMax) * 100)}px` }}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1 w-12">
                    <span className="text-[10px] font-semibold tabular-nums text-slate-600">{formatPaise(group.outflow)}</span>
                    <div
                      className="w-full rounded-t-md bg-[#ff756d] transition-all"
                      style={{ height: `${Math.max(group.outflow > 0 ? 6 : 2, (group.outflow / compMax) * 100)}px` }}
                    />
                  </div>
                </div>
                <p className="text-center text-xs font-semibold text-[#0B1F40]">{group.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#29c7a0]" />Received</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#ff756d]" />Paid out</span>
          </div>
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Collection distribution by payment method</h3>
          <p className="mt-0.5 text-xs text-slate-500">All recorded collection modes in the selected period</p>
          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
            <div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: donutBg }}>
              <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center px-1">
                <div>
                  <strong className="block text-sm font-bold tabular-nums text-[#0B1F40]">{formatPaise(methodTotal)}</strong>
                  <span className="text-[11px] text-slate-500">{methodTotal ? "Collected" : "No receipts"}</span>
                </div>
              </div>
            </div>
            <div className="w-full max-w-xs space-y-2 text-xs">
              {data.methodDistribution.map((m, idx) => (
                <div key={m.mode} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-700">
                    <i className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: donutColors[idx % donutColors.length] }} />
                    {m.label}
                  </span>
                  <strong className="tabular-nums text-[#0B1F40]">
                    {formatPaise(m.amountPaise)} <span className="font-normal text-slate-500">· {m.percent}%</span>
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* CB-04 & CB-05: Daily / Weekly / Monthly Movement + Cumulative Net Recorded Movement */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Cash &amp; bank movement trend</h3>
              <p className="text-xs text-slate-500">Inflows vs outflows grouped by {grouping}</p>
            </div>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
              {(["daily", "weekly", "monthly"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrouping(g)}
                  className={`rounded-md px-2.5 py-1 font-semibold capitalize ${grouping === g ? "bg-white text-[#0B1F40] shadow-xs" : "text-slate-500"}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          {movementSeries.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500">No cash or bank movement in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label="Inflow vs outflow movement chart"
                viewBox={`0 0 ${Math.max(520, movementSeries.length * 76 + 60)} 210`}
                className="h-52 w-full min-w-[460px]"
              >
                {(() => {
                  const w = Math.max(520, movementSeries.length * 76 + 60);
                  const top = 16,
                    bottom = 170,
                    max = Math.max(1, ...movementSeries.flatMap((p) => [p.bankIn + p.cashIn + p.otherIn, p.bankOut + p.cashOut + p.otherOut]));
                  const slot = (w - 60) / movementSeries.length;
                  const bw = Math.min(18, slot / 3);
                  return (
                    <>
                      {[0, 1, 2, 3].map((i) => {
                        const y = top + ((bottom - top) * i) / 3;
                        const v = (max * (3 - i)) / 3;
                        return (
                          <g key={i}>
                            <line x1="48" x2={w - 10} y1={y} y2={y} stroke="#eef2f7" strokeDasharray="3 3" />
                            <text x="44" y={y + 3} textAnchor="end" fontSize="9" fill="#64748b">
                              {new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v / 100)}
                            </text>
                          </g>
                        );
                      })}
                      {movementSeries.map((p, i) => {
                        const cx = 50 + i * slot + slot / 2;
                        const inflow = p.bankIn + p.cashIn + p.otherIn;
                        const outflow = p.bankOut + p.cashOut + p.otherOut;
                        const hi = (inflow / max) * (bottom - top);
                        const ho = (outflow / max) * (bottom - top);
                        return (
                          <g key={p.key}>
                            <rect x={cx - bw - 2} y={bottom - hi} width={bw} height={Math.max(inflow ? 2 : 0, hi)} rx="3" fill="#29c7a0">
                              <title>{`${p.label} · Inflow: ${formatPaise(inflow)}`}</title>
                            </rect>
                            <rect x={cx + 2} y={bottom - ho} width={bw} height={Math.max(outflow ? 2 : 0, ho)} rx="3" fill="#ff756d">
                              <title>{`${p.label} · Outflow: ${formatPaise(outflow)}`}</title>
                            </rect>
                            <text x={cx} y="188" textAnchor="middle" fontSize="9" fill="#475569">
                              {p.label}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          )}
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Cumulative net recorded movement</h3>
          <p className="mt-0.5 text-xs text-slate-500">Running net total across the selected period (not an account balance)</p>
          {movementSeries.length === 0 ? (
            <p className="mt-4 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500">Cumulative movement appears once transactions are recorded.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <svg
                role="img"
                aria-label="Cumulative net movement chart"
                viewBox={`0 0 ${Math.max(520, movementSeries.length * 76 + 60)} 200`}
                className="h-52 w-full min-w-[460px]"
              >
                {(() => {
                  let running = 0;
                  const pts = movementSeries.map((p) => {
                    running += p.bankIn + p.cashIn + p.otherIn - (p.bankOut + p.cashOut + p.otherOut);
                    return { key: p.key, label: p.label, value: running };
                  });
                  const w = Math.max(520, pts.length * 76 + 60);
                  const abs = Math.max(1, ...pts.map((p) => Math.abs(p.value)));
                  const coords = pts.map((p, i) => ({
                    ...p,
                    x: 52 + (i * (w - 80)) / Math.max(1, pts.length - 1),
                    y: 20 + ((abs - p.value) / (2 * abs)) * 136,
                  }));
                  const d = coords.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
                  return (
                    <>
                      <line x1="48" x2={w - 10} y1="88" y2="88" stroke="#cbd5e1" strokeDasharray="4 4" />
                      <path d={d} fill="none" stroke="#155dfc" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      {coords.map((p) => (
                        <g key={p.key}>
                          <circle cx={p.x} cy={p.y} r="4" fill="#155dfc" stroke="#fff" strokeWidth="1.5">
                            <title>{`${p.label}: ${formatPaise(p.value)}`}</title>
                          </circle>
                          <text x={p.x} y="182" textAnchor="middle" fontSize="9" fill="#475569">
                            {p.label}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </div>
          )}
        </section>
      </div>

      {/* CB-06, CB-07, CB-09, CB-10 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Collections classification</h3>
          <p className="mt-0.5 text-xs text-slate-500">Receipts by Invoice, Advance, Credit and EMI allocation</p>
          {data.collectionsByType.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No collections recorded in this period.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {data.collectionsByType.map((c) => {
                const max = Math.max(1, ...data.collectionsByType.map((x) => x.amountPaise));
                return (
                  <div key={c.type} className="text-xs">
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-slate-700">{c.label} ({c.count})</span>
                      <strong className="tabular-nums text-[#0B1F40]">{formatPaise(c.amountPaise)}</strong>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#155dfc]" style={{ width: `${Math.max(4, (c.amountPaise / max) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Outflow classification</h3>
          <p className="mt-0.5 text-xs text-slate-500">Settled expenses, worker payouts, referral payouts and cash/bank refunds</p>
          {data.outflowByCategory.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No settled outflows in this period.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1.5 font-medium">Category</th>
                    <th className="py-1.5 text-right font-medium">Bank / UPI</th>
                    <th className="py-1.5 text-right font-medium">Cash</th>
                    <th className="py-1.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.outflowByCategory.map((row) => (
                    <tr key={row.category} className="border-t border-slate-100">
                      <td className="py-2 font-medium text-slate-700">{row.category}</td>
                      <td className="py-2 text-right tabular-nums">{formatPaise(row.bankPaise)}</td>
                      <td className="py-2 text-right tabular-nums">{formatPaise(row.cashPaise)}</td>
                      <td className="py-2 text-right font-semibold tabular-nums text-rose-700">{formatPaise(row.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Division cash movement comparison</h3>
          <p className="mt-0.5 text-xs text-slate-500">Web Development vs Digital Marketing recorded movement</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { name: "Web Development", d: data.divisionComparison.webDev, bg: "bg-[#f4f8ff]" },
              { name: "Digital Marketing", d: data.divisionComparison.digitalMkt, bg: "bg-[#f7f4ff]" },
            ].map(({ name, d, bg }) => (
              <div key={name} className={`rounded-lg border border-slate-100 p-3 text-xs ${bg}`}>
                <p className="font-bold text-[#0B1F40]">{name}</p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between"><span className="text-slate-600">Inflows</span><strong className="text-emerald-700 tabular-nums">{formatPaise(d.inflowPaise)}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Outflows</span><strong className="text-rose-700 tabular-nums">{formatPaise(d.outflowPaise)}</strong></div>
                  <div className="flex justify-between border-t border-slate-200/70 pt-1"><span className="font-semibold">Net</span><strong className="tabular-nums text-[#0B1F40]">{formatPaise(d.netPaise)}</strong></div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={card}>
          <div className="flex items-start gap-2">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Pass-through client funds separation</h3>
              <p className="mt-0.5 text-xs text-slate-500">Client advertising deposits are held funds, never counted as agency revenue.</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500 block">Client deposits</span><strong className="tabular-nums text-[#0B1F40]">{formatPaise(data.passThroughFunds.clientFundedDepositsPaise)}</strong></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500 block">Client-funded spend</span><strong className="tabular-nums text-amber-700">{formatPaise(data.passThroughFunds.clientFundedSpentPaise)}</strong></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500 block">Client-held balance</span><strong className="tabular-nums text-[#155dfc]">{formatPaise(data.passThroughFunds.clientHeldBalancePaise)}</strong></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500 block">Agency recoverable</span><strong className="tabular-nums text-rose-700">{formatPaise(data.passThroughFunds.agencyFundedRecoverablePaise)}</strong></div>
          </div>
        </section>
      </div>

      {/* CB-08: Customer Collection Rankings */}
      <section className={card}>
        <h3 className="text-sm font-bold text-[#0B1F40]">Customer collection rankings</h3>
        <p className="mt-0.5 text-xs text-slate-500">Top customers by actual receipts in the selected period</p>
        {data.customerRankings.length === 0 ? (
          <p className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No customer collections in this period.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 font-medium">Customer</th>
                  <th className="py-2 text-right font-medium">Receipts</th>
                  <th className="py-2 text-right font-medium">Bank / UPI</th>
                  <th className="py-2 text-right font-medium">Cash</th>
                  <th className="py-2 text-right font-medium">Total Collected</th>
                </tr>
              </thead>
              <tbody>
                {data.customerRankings.map((c) => (
                  <tr key={c.customerId} className="border-t border-slate-100">
                    <td className="py-2 font-semibold">
                      <Link href={`/admin/customers/${c.customerId}`} className="text-[#155dfc] hover:underline">
                        {c.customerName}
                      </Link>
                    </td>
                    <td className="py-2 text-right tabular-nums">{c.receiptCount}</td>
                    <td className="py-2 text-right tabular-nums">{formatPaise(c.bankUpiPaise)}</td>
                    <td className="py-2 text-right tabular-nums">{formatPaise(c.cashPaise)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums text-[#0B1F40]">{formatPaise(c.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* CB-11: Searchable, Filterable Transaction Register */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F40]">Cash &amp; bank transaction register</h3>
            <p className="text-xs text-slate-500">Showing {data.register.items.length} of {data.register.totalCount} recorded entries</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, party, mode…"
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-3 text-xs"
              />
            </div>
            <select value={direction} onChange={(e) => setDirection(e.target.value as "ALL" | "INFLOW" | "OUTFLOW")} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">
              <option value="ALL">All directions</option>
              <option value="INFLOW">Inflows only</option>
              <option value="OUTFLOW">Outflows only</option>
            </select>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">
              <option value="ALL">All modes</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI_QR">UPI / QR</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="CHEQUE">Cheque</option>
            </select>
          </div>
        </div>

        {data.register.items.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500">No matching cash or bank transactions.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Reference</th>
                  <th className="py-2 font-medium">Party</th>
                  <th className="py-2 font-medium">Category</th>
                  <th className="py-2 font-medium">Mode</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                  <th className="py-2 text-right font-medium">Record</th>
                </tr>
              </thead>
              <tbody>
                {data.register.items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="py-2 tabular-nums text-slate-600">{item.date}</td>
                    <td className="py-2 font-mono font-semibold text-slate-800">{item.reference}</td>
                    <td className="py-2 text-slate-700">{item.partyName}</td>
                    <td className="py-2 text-slate-600">{item.category}</td>
                    <td className="py-2 text-slate-600">{item.paymentMode}</td>
                    <td className={`py-2 text-right font-semibold tabular-nums ${item.direction === "INFLOW" ? "text-emerald-700" : "text-rose-700"}`}>
                      {item.direction === "INFLOW" ? "+" : "−"}
                      {formatPaise(item.amountPaise)}
                    </td>
                    <td className="py-2 text-right">
                      <Link href={item.href} className="inline-flex items-center gap-1 text-[#155dfc] hover:underline">
                        Open <ExternalLink size={11} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.register.totalPages > 1 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>Page {data.register.page} of {data.register.totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={data.register.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={data.register.page >= data.register.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
