"use client";

import { AdminModulePage } from "@/components/admin/admin-module-page";
import {
  formatINR,
  getDivisionComparison,
  MOCK_SERVICE_BREAKDOWN,
  MOCK_RECEIVABLE_AGING,
  getIncomeVsExpensesData,
} from "@/data/admin-mock-data";

export default function ReportsPage() {
  const divisionComparison = getDivisionComparison();
  const incExpData = getIncomeVsExpensesData("COMBINED");

  return (
    <AdminModulePage
      title="Financial analytics & P&L reports"
      description="Consolidated Profit and Loss statements, GST 3B summaries, and division performance cuts."
      badge="FINANCE / REPORTS"
      primaryActionLabel="Generate Tax Report"
      stats={[
        { label: "Gross Revenue", value: "₹4,85,000", change: "+12.5%" },
        { label: "Direct Costs", value: "₹93,000" },
        { label: "Gross Profit", value: "₹3,92,000" },
        { label: "Net Profit Margin", value: "44.1%" },
      ]}
    >
      <div className="space-y-6">
        {/* Income vs Expenses Bar Visual */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Income versus Expenses (6-Month Rolling)</h3>
              <p className="text-[11px] text-slate-400">Total agency receipts compared against all operating and contractor expenses</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#124BFF] rounded" /> Income</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-rose-400 rounded" /> Expenses</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-2">
            {incExpData.map((d) => {
              const maxVal = 500000;
              const incomeHeight = Math.min(100, (d.income / maxVal) * 100);
              const expHeight = Math.min(100, (d.expenses / maxVal) * 100);
              return (
                <div key={d.month} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex flex-col items-center">
                  <div className="h-28 w-full flex items-end justify-center gap-2 mb-2">
                    <div
                      className="w-4 bg-[#124BFF] rounded-t transition-all"
                      style={{ height: `${incomeHeight}%` }}
                      title={`Income: ${formatINR(d.income)}`}
                    />
                    <div
                      className="w-4 bg-rose-400 rounded-t transition-all"
                      style={{ height: `${expHeight}%` }}
                      title={`Expenses: ${formatINR(d.expenses)}`}
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-700">{d.month}</span>
                  <span className="text-[10px] text-slate-500 font-semibold">{formatINR(d.income)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Division Comparison Table: Web Dev vs Digital Mkt vs Combined */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0B1F40]">Web Development vs Digital Marketing Comparison</h3>
            <p className="text-[11px] text-slate-400">Strictly reconciled: Combined equals Web Development + Digital Marketing</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Performance Metric</th>
                  <th className="py-2.5 px-3 text-right">Web Development</th>
                  <th className="py-2.5 px-3 text-right">Digital Marketing</th>
                  <th className="py-2.5 px-3 text-right bg-blue-50/50 text-[#124BFF] font-bold">Combined Agency Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {divisionComparison.map((row) => (
                  <tr key={row.metric} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{row.metric}</td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-600 tabular-nums">
                      {row.unit === "INR" ? formatINR(row.webDev) : row.webDev}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-600 tabular-nums">
                      {row.unit === "INR" ? formatINR(row.digitalMkt) : row.digitalMkt}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0B1F40] tabular-nums bg-blue-50/30">
                      {row.unit === "INR" ? formatINR(row.combined) : row.combined}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Revenue by Service and Receivable Aging */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Breakdown by Service */}
          <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Revenue Breakdown by Service Offering</h3>
              <p className="text-[11px] text-slate-400">Contribution of Web Dev &amp; Marketing deliverables</p>
            </div>
            <div className="space-y-3 pt-1">
              {MOCK_SERVICE_BREAKDOWN.map((s) => (
                <div key={s.serviceName} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{s.serviceName}</span>
                    <span className="font-bold text-slate-700 tabular-nums">{formatINR(s.amount)} ({s.percentage}%)</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${s.percentage}%`, backgroundColor: s.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Outstanding Payment Ageing */}
          <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Outstanding Payment Ageing Analysis</h3>
              <p className="text-[11px] text-slate-400">Bucket classification for unpaid invoices and credit terms</p>
            </div>
            <div className="space-y-3 pt-1">
              {MOCK_RECEIVABLE_AGING.map((b) => (
                <div key={b.bucket} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-800">{b.label}</p>
                    <p className="text-[10px] text-slate-400">{b.count} invoices awaiting settlement</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#0B1F40] tabular-nums">{formatINR(b.amount)}</p>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      b.riskLevel === "LOW" ? "bg-emerald-50 text-emerald-700" :
                      b.riskLevel === "MEDIUM" ? "bg-amber-50 text-amber-700" :
                      b.riskLevel === "HIGH" ? "bg-orange-50 text-orange-700" :
                      "bg-rose-50 text-rose-700"
                    }`}>
                      {b.riskLevel} Risk
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* P&L Statement Card */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Statement of Profit and Loss (November 2026)</h3>
              <p className="text-[11px] text-slate-400">All figures in INR (₹) • Accrual &amp; Cash basis reconciled</p>
            </div>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              Net Profit: {formatINR(214000)}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="font-bold text-slate-800">1. Total Invoiced Revenue</span>
              <span className="font-bold text-[#0B1F40] tabular-nums">{formatINR(485000)}</span>
            </div>
            <div className="flex justify-between py-1.5 text-slate-600 pl-4">
              <span>• Web Development Division</span>
              <span className="tabular-nums">{formatINR(275000)}</span>
            </div>
            <div className="flex justify-between py-1.5 text-slate-600 pl-4 border-b border-slate-100">
              <span>• Digital Marketing Division</span>
              <span className="tabular-nums">{formatINR(210000)}</span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="font-bold text-slate-800">2. Less: Direct Costs (Worker Pay &amp; Ad Spend)</span>
              <span className="font-bold text-rose-600 tabular-nums">-{formatINR(93000)}</span>
            </div>
            <div className="flex justify-between py-1.5 text-slate-600 pl-4">
              <span>• Contractor &amp; Worker Project Payouts</span>
              <span className="tabular-nums">{formatINR(45000)}</span>
            </div>
            <div className="flex justify-between py-1.5 text-slate-600 pl-4 border-b border-slate-100">
              <span>• Client Digital Ad Spend (Recoverable)</span>
              <span className="tabular-nums">{formatINR(48000)}</span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="font-bold text-slate-800">3. Less: Operating Expenses (Rent, Software, Utilities)</span>
              <span className="font-bold text-rose-600 tabular-nums">-{formatINR(178000)}</span>
            </div>

            <div className="flex justify-between py-3 border-t-2 border-slate-900 font-extrabold text-sm text-[#0B1F40] bg-slate-50 px-3 rounded-lg">
              <span>4. Net Operating Profit</span>
              <span className="text-emerald-700 tabular-nums">{formatINR(214000)}</span>
            </div>
          </div>
        </div>
      </div>
    </AdminModulePage>
  );
}
