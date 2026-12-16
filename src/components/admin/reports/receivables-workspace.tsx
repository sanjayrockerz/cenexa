"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Calendar, CheckCircle2, CreditCard, RefreshCw, Search } from "lucide-react";
import { formatPaise } from "@/types/admin";
import {
  getReceivablesWorkspaceData,
  type AnalyticsDivision,
  type ReceivablesWorkspaceData,
} from "@/lib/data/analytics-workspaces";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";

const card = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]";

export function ReceivablesWorkspace({
  division,
  onMfaRequired,
}: {
  division: AnalyticsDivision;
  onMfaRequired: () => void;
}) {
  const [data, setData] = useState<ReceivablesWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [bucket, setBucket] = useState("ALL");
  const [page, setPage] = useState(1);
  const seqRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getReceivablesWorkspaceData({
        division,
        search,
        bucket,
        page,
        pageSize: 15,
      });
      if (seq !== seqRef.current) return;
      setData(res);
    } catch (err) {
      if (seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load Receivables analytics.";
      if (msg.includes("MFA_STEP_UP_REQUIRED") || msg.includes("MFA_ENROLLMENT_REQUIRED")) {
        onMfaRequired();
      } else {
        setError(msg);
      }
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [division, search, bucket, page, onMfaRequired]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 120);
    return () => window.clearTimeout(t);
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [division, search, bucket]);

  const handleExport = async (format: ReportFormat) => {
    if (!data || loading) return;
    const rows: (string | number)[][] = [
      ["Report", "Receivables & Ageing"],
      ["Division", division],
      ["As-Of Date (Asia/Kolkata)", data.asOfDate],
      ["Monetary Unit", "INR"],
      ["Total Open Receivables (INR)", (data.summary.totalOutstandingPaise / 100).toFixed(2)],
      ["Not Yet Due (INR)", (data.summary.notYetDuePaise / 100).toFixed(2)],
      ["Due Today (INR)", (data.summary.dueTodayPaise / 100).toFixed(2)],
      ["Overdue (INR)", (data.summary.overduePaise / 100).toFixed(2)],
      ["Missing Due Date (INR)", (data.summary.missingDueDatePaise / 100).toFixed(2)],
      [],
      ["Invoice No.", "Customer", "Division", "Type", "Due Date", "Days Overdue", "Status", "Balance (INR)"],
      ...data.register.items.map((r) => [
        r.invoiceNumber,
        r.customerName,
        r.division,
        r.invoiceType,
        r.dueDate,
        r.daysOverdue,
        r.status,
        (r.balancePaise / 100).toFixed(2),
      ]),
    ];
    await downloadReport(`cenexa-receivables-${division.toLowerCase()}`, rows, format);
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
    return <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Receivables analytics…</div>;
  }

  if (!data) return null;

  const s = data.summary;
  const bucketColors: Record<string, string> = {
    NOT_DUE: "bg-[#29c7a0]",
    DUE_TODAY: "bg-amber-400",
    OVERDUE_1_30: "bg-[#155dfc]",
    OVERDUE_31_60: "bg-amber-500",
    OVERDUE_61_90: "bg-orange-500",
    OVERDUE_90_PLUS: "bg-[#ff756d]",
    MISSING_DUE_DATE: "bg-slate-400",
  };
  const bucketDots: Record<string, string> = {
    NOT_DUE: "bg-[#29c7a0]",
    DUE_TODAY: "bg-amber-400",
    OVERDUE_1_30: "bg-[#155dfc]",
    OVERDUE_31_60: "bg-amber-500",
    OVERDUE_61_90: "bg-orange-500",
    OVERDUE_90_PLUS: "bg-[#ff756d]",
    MISSING_DUE_DATE: "bg-slate-400",
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* RC-01 & RC-02 & RC-14: Hero + 4 Due-Date Cards + Export */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F40]">Receivables &amp; Collections</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Current as-of balance on {data.asOfDate} (Asia/Kolkata). Separate from period collections; invoice-linked schedules are deduplicated.
            </p>
          </div>
          <ReportExportControls disabled={loading || !data} onExport={handleExport} label="Export Receivables" />
        </div>

        <div className="rounded-xl bg-[#eaf0ff] p-4 text-[#155dfc]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold">Outstanding invoice receivables</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.totalOutstandingPaise)}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                {s.openInvoiceCount} open invoices across {s.customerCount} customers (as of {data.asOfDate})
              </p>
            </div>
            {s.missingDueDatePaise > 0 && (
              <span className="rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700">
                Missing due date: {formatPaise(s.missingDueDatePaise)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-[#e6f6ed] p-3.5 text-[#16804a]">
            <p className="text-xs font-semibold">Not yet due</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.notYetDuePaise)}</p>
            <p className="text-[11px] opacity-80">Due after {data.asOfDate}</p>
          </div>
          <div className="rounded-xl bg-[#fff1d7] p-3.5 text-[#a86608]">
            <p className="text-xs font-semibold">Due today</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.dueTodayPaise)}</p>
            <p className="text-[11px] opacity-80">Scheduled for {data.asOfDate}</p>
          </div>
          <div className="rounded-xl bg-[#fde8eb] p-3.5 text-[#c82d4c]">
            <p className="text-xs font-semibold">Overdue</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.overduePaise)}</p>
            <p className="text-[11px] opacity-80">Past due date</p>
          </div>
          <div className="rounded-xl bg-[#efeaff] p-3.5 text-[#6d28d9]">
            <p className="text-xs font-semibold">Expected in next 30 days</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#0B1F40]">{formatPaise(s.expectedNext30DaysPaise)}</p>
            <p className="text-[11px] opacity-80">Due today through +30d</p>
          </div>
        </div>
      </section>

      {/* RC-03 & RC-04: Receivable Ageing Structure + Expected Collection Timeline */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Receivable ageing structure</h3>
          <p className="mt-0.5 text-xs text-slate-500">Live as-of balances grouped by invoice due date</p>
          <div className="mt-4 space-y-3">
            {data.ageingBuckets.map((b) => (
              <div key={b.key} className="text-xs">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-700">
                    <i className={`h-2.5 w-2.5 rounded-full ${bucketDots[b.key] || "bg-slate-400"}`} />
                    {b.label} <span className="text-slate-400">({b.count})</span>
                  </span>
                  <strong className="tabular-nums text-[#0B1F40]">
                    {formatPaise(b.amountPaise)} <span className="font-normal text-slate-500">· {b.percent}%</span>
                  </strong>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${bucketColors[b.key] || "bg-slate-400"}`}
                    style={{ width: `${b.amountPaise > 0 ? Math.max(3, b.percent) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <section className={card}>
            <h3 className="text-sm font-bold text-[#0B1F40]">Expected collection timeline</h3>
            <p className="mt-0.5 text-xs text-slate-500">Scheduled open invoice dues (excluding already-overdue invoices)</p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                { label: "Next 7 days", value: s.expectedNext7DaysPaise },
                { label: "Next 30 days", value: s.expectedNext30DaysPaise },
                { label: "Next 90 days", value: s.expectedNext90DaysPaise },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <Calendar size={14} className="text-[#155dfc]" />
                  <p className="mt-2 font-semibold text-[#0B1F40]">{item.label}</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-[#155dfc]">{formatPaise(item.value)}</p>
                  <p className="text-[11px] text-slate-500">Scheduled dues</p>
                </div>
              ))}
            </div>
          </section>

          {/* RC-13 & RC-07: Invoice Type Split + Division Comparison */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className={card}>
              <h3 className="text-sm font-bold text-[#0B1F40]">By invoice type</h3>
              <div className="mt-3 space-y-2 text-xs">
                {data.byInvoiceType.length === 0 ? (
                  <p className="text-slate-500">No open invoices.</p>
                ) : (
                  data.byInvoiceType.map((t) => (
                    <div key={t.type} className="flex justify-between border-b border-slate-100 pb-1.5 last:border-0">
                      <span className="text-slate-600">{t.label} ({t.count})</span>
                      <strong className="tabular-nums text-[#0B1F40]">{formatPaise(t.amountPaise)}</strong>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className={card}>
              <h3 className="text-sm font-bold text-[#0B1F40]">Division receivables</h3>
              <div className="mt-3 space-y-2 text-xs">
                {[
                  { name: "Web Development", d: data.divisionComparison.webDev },
                  { name: "Digital Marketing", d: data.divisionComparison.digitalMkt },
                ].map(({ name, d }) => (
                  <div key={name} className="rounded-lg bg-slate-50 p-2.5">
                    <div className="flex justify-between font-semibold text-[#0B1F40]">
                      <span>{name} ({d.count})</span>
                      <span className="tabular-nums">{formatPaise(d.totalPaise)}</span>
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                      <span>Overdue: <strong className="text-rose-700">{formatPaise(d.overduePaise)}</strong></span>
                      <span>Not due: <strong className="text-emerald-700">{formatPaise(d.notDuePaise)}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* RC-05, RC-06, RC-12: Advance & EMI Schedule Summaries + Deduplicated Reconciliation */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Advance schedule summary</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Informational order schedule (not summed into open invoice total)</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-600">Active advance orders</span><strong>{data.advanceSummary.activeCount}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Total order value</span><strong className="tabular-nums">{formatPaise(data.advanceSummary.totalOrderValuePaise)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Received so far</span><strong className="tabular-nums text-emerald-700">{formatPaise(data.advanceSummary.receivedPaise)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Remaining balance</span><strong className="tabular-nums text-amber-700">{formatPaise(data.advanceSummary.remainingPaise)}</strong></div>
          </div>
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">EMI schedule summary</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Unbilled future instalments only; invoiced instalments sit in open invoices</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-600">Active EMI plans</span><strong>{data.emiSummary.activeCount}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Collected instalments</span><strong className="tabular-nums text-emerald-700">{formatPaise(data.emiSummary.collectedInstalmentsPaise)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Upcoming unbilled</span><strong className="tabular-nums text-[#155dfc]">{formatPaise(data.emiSummary.upcomingUnbilledPaise)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Overdue unbilled</span><strong className="tabular-nums text-rose-700">{formatPaise(data.emiSummary.overdueUnbilledPaise)}</strong></div>
          </div>
        </section>

        <section className={card}>
          <div className="flex items-center gap-1.5 text-sm font-bold text-[#0B1F40]">
            <CheckCircle2 size={15} className="text-emerald-600" /> Balance reconciliation
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">Invoice-linked schedules are deduplicated</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-600">Not yet due + Due today</span><strong className="tabular-nums">{formatPaise(s.notYetDuePaise + s.dueTodayPaise)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-600">Overdue + Missing due</span><strong className="tabular-nums text-rose-700">{formatPaise(s.overduePaise + s.missingDueDatePaise)}</strong></div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5 font-bold text-[#0B1F40]">
              <span>Reconciled total</span>
              <span className="tabular-nums">{formatPaise(s.totalOutstandingPaise)}</span>
            </div>
          </div>
        </section>
      </div>

      {/* RC-10 & RC-11: Collection Follow-Up Priorities + Customer Drill-Down */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Collection priorities</h3>
          <p className="mt-0.5 text-xs text-slate-500">Overdue and due-today invoices requiring immediate follow-up</p>
          {data.followUpPriorities.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No overdue or due-today invoices.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 font-medium">Invoice</th>
                    <th className="py-2 font-medium">Customer</th>
                    <th className="py-2 text-right font-medium">Overdue</th>
                    <th className="py-2 text-right font-medium">Balance</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.followUpPriorities.map((inv) => (
                    <tr key={inv.invoiceId} className="border-t border-slate-100">
                      <td className="py-2 font-mono font-semibold text-slate-800">{inv.invoiceNumber}</td>
                      <td className="py-2 text-slate-700">{inv.customerName}</td>
                      <td className="py-2 text-right tabular-nums text-rose-700">{inv.daysOverdue > 0 ? `${inv.daysOverdue}d` : "Due today"}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">{formatPaise(inv.balancePaise)}</td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/admin/finance/payments?customerId=${inv.customerId}&invoiceId=${inv.invoiceId}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#155dfc] hover:underline"
                          >
                            <CreditCard size={11} /> Collect
                          </Link>
                          <Link
                            href="/admin/system/notifications"
                            className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                          >
                            <Bell size={11} /> Remind
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={card}>
          <h3 className="text-sm font-bold text-[#0B1F40]">Customer receivable drill-down</h3>
          <p className="mt-0.5 text-xs text-slate-500">Customers ranked by open invoice balance</p>
          {data.customerPriorities.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No outstanding customer balances.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 font-medium">Customer</th>
                    <th className="py-2 text-right font-medium">Open</th>
                    <th className="py-2 text-right font-medium">Overdue</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.customerPriorities.slice(0, 10).map((c) => (
                    <tr key={c.customerId} className="border-t border-slate-100">
                      <td className="py-2 font-semibold">
                        <Link href={`/admin/customers/${c.customerId}`} className="text-[#155dfc] hover:underline">
                          {c.customerName}
                        </Link>
                      </td>
                      <td className="py-2 text-right tabular-nums">{c.openInvoices}</td>
                      <td className="py-2 text-right tabular-nums text-rose-700">{formatPaise(c.overduePaise)}</td>
                      <td className="py-2 text-right font-semibold tabular-nums text-[#0B1F40]">{formatPaise(c.totalOutstandingPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* RC-09: Searchable, Paginated Open Invoice Register */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F40]">Open receivables register</h3>
            <p className="text-xs text-slate-500">Showing {data.register.items.length} of {data.register.totalCount} open invoices</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice or customer…"
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-3 text-xs"
              />
            </div>
            <select value={bucket} onChange={(e) => setBucket(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">
              <option value="ALL">All ageing buckets</option>
              {data.ageingBuckets.map((b) => (
                <option key={b.key} value={b.key}>{b.label}</option>
              ))}
            </select>
          </div>
        </div>

        {data.register.items.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500">No open invoices match the selected filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 font-medium">Invoice</th>
                  <th className="py-2 font-medium">Customer</th>
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 font-medium">Due Date</th>
                  <th className="py-2 text-right font-medium">Overdue</th>
                  <th className="py-2 text-right font-medium">Total</th>
                  <th className="py-2 text-right font-medium">Balance</th>
                  <th className="py-2 text-right font-medium">Collect</th>
                </tr>
              </thead>
              <tbody>
                {data.register.items.map((inv) => (
                  <tr key={inv.invoiceId} className="border-t border-slate-100">
                    <td className="py-2 font-mono font-semibold text-slate-800">{inv.invoiceNumber}</td>
                    <td className="py-2">
                      <Link href={`/admin/customers/${inv.customerId}`} className="text-[#155dfc] hover:underline">
                        {inv.customerName}
                      </Link>
                    </td>
                    <td className="py-2 text-slate-600">{inv.invoiceType}</td>
                    <td className="py-2 tabular-nums text-slate-600">{inv.dueDate}</td>
                    <td className="py-2 text-right tabular-nums text-rose-700">{inv.daysOverdue > 0 ? `${inv.daysOverdue}d` : "—"}</td>
                    <td className="py-2 text-right tabular-nums">{formatPaise(inv.totalPaise)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums text-[#0B1F40]">{formatPaise(inv.balancePaise)}</td>
                    <td className="py-2 text-right">
                      <Link href={`/admin/finance/payments?customerId=${inv.customerId}&invoiceId=${inv.invoiceId}`} className="font-semibold text-[#155dfc] hover:underline">
                        Record payment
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
