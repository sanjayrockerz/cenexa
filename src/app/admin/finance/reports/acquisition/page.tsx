"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import {
  getCustomerAcquisitionAnalytics,
  type CustomerAcquisitionAnalytics,
  type CustomerAcquisitionChannel,
} from "@/lib/data/customer-acquisition";
import {
  normalizeAdminDateRange,
  type AdminDatePreset,
} from "@/lib/admin-controls/date-range";
import { downloadReport } from "@/lib/admin-controls/report-export";
import {
  buildMonthlyBuckets,
  computeAcquisitionSummary,
  computeCollectionRatePercent,
  formatCustomerCount,
  getAcquisitionChannelColor,
  getAcquisitionChannelLabel,
} from "@/lib/admin-controls/customer-acquisition-helpers";
import { formatPaise } from "@/types/admin";
import {
  ArrowDownToLine,
  ArrowUpDown,
  GitBranch,
  Percent,
  UserCheck,
  Users,
} from "lucide-react";

type SortColumn =
  | "channel"
  | "customers"
  | "invoiceValue"
  | "collections"
  | "outstanding"
  | "collectionRate";

export default function CustomerAcquisitionPage() {
  const [data, setData] = useState<CustomerAcquisitionAnalytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  const [division, setDivision] = useState<
    "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
  >("COMBINED");
  const [preset, setPreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>("customers");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const range = useMemo(
    () =>
      normalizeAdminDateRange(preset, new Date(), {
        from: dateFrom,
        to: dateTo,
      }),
    [preset, dateFrom, dateTo]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void getCustomerAcquisitionAnalytics({
      division,
      dateFrom: range.from,
      dateTo: range.to,
    })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Acquisition analytics could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [division, range, retryKey]);

  const channels = useMemo(() => data?.channels || [], [data]);
  const total = data?.totalCustomers || 0;
  const summary = useMemo(
    () => computeAcquisitionSummary(total, channels),
    [total, channels]
  );
  const monthlyBuckets = useMemo(
    () => buildMonthlyBuckets(data?.monthly || []),
    [data]
  );
  const maxMonthTotal = useMemo(
    () => Math.max(1, ...monthlyBuckets.map((m) => m.totalCustomers)),
    [monthlyBuckets]
  );

  const sortedChannels = useMemo(() => {
    const copy = [...channels];
    copy.sort((a: CustomerAcquisitionChannel, b: CustomerAcquisitionChannel) => {
      let cmp = 0;
      switch (sortColumn) {
        case "channel":
          cmp = getAcquisitionChannelLabel(a.source).localeCompare(
            getAcquisitionChannelLabel(b.source)
          );
          break;
        case "customers":
          cmp = a.customerCount - b.customerCount;
          break;
        case "invoiceValue":
          cmp = a.invoiceValuePaise - b.invoiceValuePaise;
          break;
        case "collections":
          cmp = a.collectionsPaise - b.collectionsPaise;
          break;
        case "outstanding":
          cmp = a.outstandingPaise - b.outstandingPaise;
          break;
        case "collectionRate": {
          const rateA =
            computeCollectionRatePercent(
              a.invoiceValuePaise,
              a.collectionsPaise
            ) ?? -1;
          const rateB =
            computeCollectionRatePercent(
              b.invoiceValuePaise,
              b.collectionsPaise
            ) ?? -1;
          cmp = rateA - rateB;
          break;
        }
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [channels, sortColumn, sortDir]);

  const financialTotals = useMemo(() => {
    return channels.reduce(
      (acc, row) => ({
        customers: acc.customers + row.customerCount,
        invoiceValuePaise: acc.invoiceValuePaise + row.invoiceValuePaise,
        collectionsPaise: acc.collectionsPaise + row.collectionsPaise,
        outstandingPaise: acc.outstandingPaise + row.outstandingPaise,
      }),
      {
        customers: 0,
        invoiceValuePaise: 0,
        collectionsPaise: 0,
        outstandingPaise: 0,
      }
    );
  }, [channels]);

  const toggleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(col);
      setSortDir(col === "channel" ? "asc" : "desc");
    }
  };

  const singleMonth = monthlyBuckets.length === 1 ? monthlyBuckets[0] : null;
  const activeMonthTooltip =
    monthlyBuckets.find((m) => m.month === hoveredMonth) || null;
  const lastTwoMonths =
    monthlyBuckets.length >= 2 ? monthlyBuckets.slice(-2) : null;
  const monthDelta = lastTwoMonths
    ? lastTwoMonths[1].totalCustomers - lastTwoMonths[0].totalCustomers
    : null;

  return (
    <AdminModulePage
      title="Customer Acquisition"
      description="Acquisition channels, attribution coverage, and lifetime channel revenue"
      headerActions={
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="acq-period">
            Reporting period
          </label>
          <select
            id="acq-period"
            className="admin-filter-control w-[150px]"
            value={preset}
            onChange={(event) =>
              setPreset(event.target.value as AdminDatePreset)
            }
          >
            <option value="ALL">All Time</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="LAST_MONTH">Last Month</option>
            <option value="LAST_3_MONTHS">Last 3 Months</option>
            <option value="LAST_6_MONTHS">Last 6 Months</option>
            <option value="THIS_YEAR">This Year</option>
            <option value="CUSTOM">Custom Range</option>
          </select>
          <label className="sr-only" htmlFor="acq-division">
            Business division
          </label>
          <select
            id="acq-division"
            className="admin-filter-control w-[170px]"
            value={division}
            onChange={(event) =>
              setDivision(event.target.value as typeof division)
            }
          >
            <option value="COMBINED">Combined</option>
            <option value="WEB_DEV">Web Development</option>
            <option value="DIGITAL_MKT">Digital Marketing</option>
          </select>
          {data && (
            <button
              type="button"
              className="admin-action border border-slate-200 bg-white text-slate-700"
              onClick={() =>
                void downloadReport(
                  "cenexa-customer-acquisition.csv",
                  [
                    [
                      "Channel",
                      "Customers",
                      "Invoice Value (INR)",
                      "Collections (INR)",
                      "Outstanding (INR)",
                      "Collection Rate (%)",
                    ],
                    ...sortedChannels.map((row) => {
                      const rate = computeCollectionRatePercent(
                        row.invoiceValuePaise,
                        row.collectionsPaise
                      );
                      return [
                        getAcquisitionChannelLabel(row.source),
                        row.customerCount,
                        row.invoiceValuePaise / 100,
                        row.collectionsPaise / 100,
                        row.outstandingPaise / 100,
                        rate === null ? "N/A" : `${rate}%`,
                      ];
                    }),
                  ],
                  "csv"
                )
              }
            >
              <ArrowDownToLine size={15} /> Export
            </button>
          )}
        </div>
      }
      stats={[
        {
          label: "New customers",
          value: loading ? "—" : String(summary.newCustomers),
          tone: "blue",
          icon: <Users size={18} />,
        },
        {
          label: "Attributed customers",
          value: loading ? "—" : String(summary.attributedCustomers),
          tone: "green",
          icon: <UserCheck size={18} />,
        },
        {
          label: "Attribution coverage",
          value: loading ? "—" : `${summary.attributionCoveragePercent}%`,
          tone: "purple",
          icon: <Percent size={18} />,
        },
        {
          label: "Active acquisition channels",
          value: loading ? "—" : String(summary.activeChannels),
          tone: "orange",
          icon: <GitBranch size={18} />,
        },
      ]}
    >
      {preset === "CUSTOM" && (
        <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <label className="admin-form-field">
            From
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>
          <label className="admin-form-field">
            To
            <input
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={() => setRetryKey((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <p
          role="status"
          className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500"
        >
          Loading customer acquisition data…
        </p>
      ) : (
        <>
          {/* Compact Single Acquisition Breakdown Card */}
          <section
            className="admin-chart-card h-auto space-y-4"
            aria-labelledby="acq-breakdown-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="acq-breakdown-title"
                  className="text-base font-bold text-[#0B1F40]"
                >
                  Acquisition breakdown
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Customer share by acquisition channel in the selected period
                </p>
              </div>
              {total > 0 && (
                <span className="text-xs font-semibold text-slate-500">
                  {formatCustomerCount(total)} total
                </span>
              )}
            </div>

            {total === 0 || channels.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No customers were acquired in this reporting period.
              </p>
            ) : (
              <>
                {/* Segmented distribution bar */}
                <div
                  className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label="Customer acquisition share bar"
                >
                  {channels.map((row) => {
                    const pct = (row.customerCount / total) * 100;
                    if (pct <= 0) return null;
                    return (
                      <div
                        key={row.source}
                        title={`${getAcquisitionChannelLabel(row.source)}: ${formatCustomerCount(row.customerCount)} (${Math.round(pct)}%)`}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: getAcquisitionChannelColor(
                            row.source
                          ),
                        }}
                      />
                    );
                  })}
                </div>

                {/* Channel rows */}
                <div className="divide-y divide-slate-100">
                  {channels.map((row) => {
                    const pct = Math.round((row.customerCount / total) * 100);
                    return (
                      <div
                        key={row.source}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                      >
                        <span className="flex items-center gap-2.5 font-medium text-slate-700">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: getAcquisitionChannelColor(
                                row.source
                              ),
                            }}
                          />
                          {getAcquisitionChannelLabel(row.source)}
                        </span>
                        <span className="flex items-center gap-4 tabular-nums">
                          <span className="text-slate-600">
                            {formatCustomerCount(row.customerCount)}
                          </span>
                          <strong className="w-10 text-right font-semibold text-[#0B1F40]">
                            {pct}%
                          </strong>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Data-Adaptive Monthly Customer Acquisition */}
          <section
            className="admin-chart-card h-auto space-y-4"
            aria-labelledby="acq-monthly-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2
                  id="acq-monthly-title"
                  className="text-base font-bold text-[#0B1F40]"
                >
                  Monthly acquisition
                </h2>
                {singleMonth && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {singleMonth.label}
                  </span>
                )}
              </div>
              {monthDelta !== null && lastTwoMonths && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    monthDelta > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : monthDelta < 0
                      ? "bg-rose-50 text-rose-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {monthDelta > 0 ? `+${monthDelta}` : monthDelta} vs{" "}
                  {lastTwoMonths[0].label}
                </span>
              )}
            </div>

            {monthlyBuckets.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No monthly customer registrations are available for this period.
              </p>
            ) : singleMonth ? (
              <div className="space-y-4">
                <div className="grid items-center gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
                  <div>
                    <div className="text-3xl font-extrabold text-[#0B1F40] tabular-nums">
                      {singleMonth.totalCustomers}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      New customers this month ·{" "}
                      {singleMonth.attributionPercent}% attributed
                    </p>
                  </div>
                  <div className="space-y-2">
                    {singleMonth.channels.map((ch) => (
                      <div
                        key={ch.source}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="flex items-center gap-2 text-slate-700">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: ch.color }}
                          />
                          {ch.label}
                        </span>
                        <strong className="tabular-nums text-[#0B1F40]">
                          {ch.customerCount}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Monthly trend becomes available as more historical data is
                  recorded.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Interactive Stacked Bar Chart (height ~260px) */}
                <div className="relative flex h-[260px] flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                  <div className="flex h-[196px] items-end gap-3 overflow-x-auto pb-1">
                    {monthlyBuckets.map((bucket) => {
                      const heightPct = Math.max(
                        8,
                        (bucket.totalCustomers / maxMonthTotal) * 100
                      );
                      return (
                        <button
                          key={bucket.month}
                          type="button"
                          onMouseEnter={() => setHoveredMonth(bucket.month)}
                          onFocus={() => setHoveredMonth(bucket.month)}
                          onMouseLeave={() => setHoveredMonth(null)}
                          className="group flex h-full min-w-[44px] flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none"
                          aria-label={`${bucket.label}: ${formatCustomerCount(bucket.totalCustomers)}`}
                        >
                          <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                            {bucket.totalCustomers}
                          </span>
                          <div
                            className="flex w-full max-w-[44px] flex-col-reverse overflow-hidden rounded-t-md ring-1 ring-black/5 transition-opacity group-hover:opacity-90 group-focus-visible:ring-2 group-focus-visible:ring-[#155DFC]"
                            style={{ height: `${heightPct}%` }}
                          >
                            {bucket.channels.map((ch) => (
                              <span
                                key={ch.source}
                                style={{
                                  height: `${(ch.customerCount / bucket.totalCustomers) * 100}%`,
                                  minHeight: 3,
                                  backgroundColor: ch.color,
                                }}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-3 overflow-x-auto border-t border-slate-200 pt-2">
                    {monthlyBuckets.map((bucket) => (
                      <span
                        key={bucket.month}
                        className="min-w-[44px] flex-1 truncate text-center text-[11px] font-medium text-slate-500"
                      >
                        {bucket.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Hover/Focus Tooltip Detail Strip */}
                {activeMonthTooltip ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                    <strong className="text-[#0B1F40]">
                      {activeMonthTooltip.label} —{" "}
                      {formatCustomerCount(activeMonthTooltip.totalCustomers)}
                    </strong>
                    <div className="flex flex-wrap gap-3">
                      {activeMonthTooltip.channels.map((ch) => (
                        <span
                          key={ch.source}
                          className="flex items-center gap-1.5 text-slate-700"
                        >
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: ch.color }}
                          />
                          {ch.label}: <strong>{ch.customerCount}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Hover or focus any month bar to inspect its channel
                    breakdown.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Financial Performance by Channel */}
          <section
            className="admin-chart-card h-auto overflow-hidden space-y-3"
            aria-labelledby="acq-financial-title"
          >
            <div>
              <h2
                id="acq-financial-title"
                className="text-base font-bold text-[#0B1F40]"
              >
                Financial performance by channel
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Lifetime issued invoices and recorded collections for customers
                acquired during the selected reporting period
              </p>
            </div>

            {sortedChannels.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No channel financial activity to display for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[760px]">
                  <thead>
                    <tr>
                      <th className="text-left">
                        <button
                          type="button"
                          onClick={() => toggleSort("channel")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Channel <ArrowUpDown size={12} />
                        </button>
                      </th>
                      <th className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("customers")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Customers <ArrowUpDown size={12} />
                        </button>
                      </th>
                      <th className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("invoiceValue")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Invoice Value <ArrowUpDown size={12} />
                        </button>
                      </th>
                      <th className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("collections")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Collections <ArrowUpDown size={12} />
                        </button>
                      </th>
                      <th className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("outstanding")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Outstanding <ArrowUpDown size={12} />
                        </button>
                      </th>
                      <th className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("collectionRate")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#155DFC]"
                        >
                          Collection Rate <ArrowUpDown size={12} />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedChannels.map((row) => {
                      const rate = computeCollectionRatePercent(
                        row.invoiceValuePaise,
                        row.collectionsPaise
                      );
                      return (
                        <tr key={row.source}>
                          <td>
                            <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                              <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: getAcquisitionChannelColor(
                                    row.source
                                  ),
                                }}
                              />
                              {getAcquisitionChannelLabel(row.source)}
                            </span>
                          </td>
                          <td className="text-right tabular-nums">
                            {row.customerCount}
                          </td>
                          <td className="text-right tabular-nums">
                            {formatPaise(row.invoiceValuePaise)}
                          </td>
                          <td className="text-right tabular-nums">
                            {formatPaise(row.collectionsPaise)}
                          </td>
                          <td className="text-right tabular-nums">
                            {formatPaise(row.outstandingPaise)}
                          </td>
                          <td className="text-right tabular-nums">
                            {rate === null ? "—" : `${rate}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/70 font-bold text-[#0B1F40]">
                      <td>Total</td>
                      <td className="text-right tabular-nums">
                        {financialTotals.customers}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatPaise(financialTotals.invoiceValuePaise)}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatPaise(financialTotals.collectionsPaise)}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatPaise(financialTotals.outstandingPaise)}
                      </td>
                      <td className="text-right tabular-nums">
                        {(() => {
                          const totalRate = computeCollectionRatePercent(
                            financialTotals.invoiceValuePaise,
                            financialTotals.collectionsPaise
                          );
                          return totalRate === null ? "—" : `${totalRate}%`;
                        })()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </AdminModulePage>
  );
}
