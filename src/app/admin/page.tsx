"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  CreditCard,
  UserPlus,
  Receipt,
  Calendar,
  MessageSquare,
  Search,
  Users,
  FolderGit2,
  TrendingUp,
  UserCheck,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { BusinessLine, Transaction, ProjectEntity, formatPaise } from "@/types/admin";
import { getDashboardOverviewData } from "@/lib/data/dashboard-metrics";
import { getProjects } from "@/lib/data/projects";
import { KpiCard } from "@/components/admin/dashboard/kpi-card";
import { TransactionDrawer } from "@/components/admin/dashboard/transaction-drawer";
import {
  QuickActionModals,
  ModalType,
} from "@/components/admin/dashboard/quick-action-modals";

type OverviewData = Awaited<ReturnType<typeof getDashboardOverviewData>>;

export default function AdminDashboardPage() {
  const [businessLine, setBusinessLine] = useState<BusinessLine>("COMBINED");
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [txnSearch, setTxnSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [realProjects, setRealProjects] = useState<ProjectEntity[]>([]);
  const [openBreakdown, setOpenBreakdown] = useState<"ADVANCE" | "CREDIT" | "EMI" | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, prjs] = await Promise.all([
        getDashboardOverviewData(businessLine),
        getProjects({ division: businessLine }),
      ]);
      setOverview(ov);
      setRealProjects(prjs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data from Supabase.");
    } finally {
      setLoading(false);
    }
  }, [businessLine]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const fin = overview?.financialMetrics;
  const master = overview?.masterMetrics;

  const filteredTransactions = useMemo(() => {
    const list = overview?.recentTransactions || [];
    if (!txnSearch.trim()) return list;
    const q = txnSearch.toLowerCase();
    return list.filter(
      (t) =>
        (t.customerName || "").toLowerCase().includes(q) ||
        t.paymentNumber.toLowerCase().includes(q) ||
        (t.invoiceNumber || "").toLowerCase().includes(q)
    );
  }, [overview, txnSearch]);

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B1F40] tracking-tight">
            Executive Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live agency operations, billing, and collections from Supabase PostgreSQL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 text-xs font-bold">
            {(["COMBINED", "WEB_DEV", "DIGITAL_MKT"] as BusinessLine[]).map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => setBusinessLine(line)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  businessLine === line
                    ? "bg-[#124BFF] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {line === "COMBINED"
                  ? "Combined"
                  : line === "WEB_DEV"
                  ? "Web Dev"
                  : "Digital Mkt"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveModal("CUSTOMER")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <UserPlus size={14} /> Customer
          </button>
          <button
            type="button"
            onClick={() => setActiveModal("INVOICE")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-700 text-xs font-bold text-white cursor-pointer"
          >
            <Plus size={14} /> New Invoice
          </button>
          <button
            type="button"
            onClick={() => setActiveModal("PAYMENT")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer"
          >
            <CreditCard size={14} /> Collect Payment
          </button>
          <button
            type="button"
            onClick={() => setActiveModal("EXPENSE")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Receipt size={14} /> Expense
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Invoiced"
          value={fin ? formatPaise(fin.totalInvoicedPaise) : "₹0"}
          subtext={`${fin?.overdueInvoicesCount || 0} overdue invoices`}
          subtextTone={(fin?.overdueInvoicesCount || 0) > 0 ? "danger" : "default"}
        />
        <KpiCard
          title="Total Collections"
          value={fin ? formatPaise(fin.totalCollectedPaise) : "₹0"}
          subtext="Verified payment receipts"
          subtextTone="success"
        />
        <KpiCard
          title="Outstanding Receivables"
          value={fin ? formatPaise(fin.totalOutstandingPaise) : "₹0"}
          subtext="Unpaid invoice balance"
          subtextTone="warning"
        />
        <KpiCard
          title="Net Position"
          value={fin ? formatPaise(fin.netProfitPaise) : "₹0"}
          subtext={`Expenses: ${fin ? formatPaise(fin.totalExpensesPaise) : "₹0"}`}
        />
      </div>

      {/* Operational Master Data KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/admin/customers"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#124BFF]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Active Customers</p>
            <p className="text-2xl font-black text-[#0B1F40] mt-1">
              {loading ? "—" : master?.activeCustomers ?? 0}
            </p>
          </div>
          <Users size={20} className="text-[#124BFF]" />
        </Link>

        <Link
          href="/admin/projects"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#124BFF]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Active Projects</p>
            <p className="text-2xl font-black text-[#0B1F40] mt-1">
              {loading ? "—" : master?.activeProjects ?? 0}
            </p>
          </div>
          <FolderGit2 size={20} className="text-emerald-600" />
        </Link>

        <Link
          href="/admin/management/workers"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#124BFF]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Active Workers</p>
            <p className="text-2xl font-black text-[#0B1F40] mt-1">
              {loading ? "—" : master?.activeWorkers ?? 0}
            </p>
          </div>
          <UserCheck size={20} className="text-violet-600" />
        </Link>
      </div>

      {/* Section 4.3 / 5.2 / 8.1: Interactive Advance, Credit & EMI Breakdown Dropdowns + Payment Modes */}
      {overview && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Advance Breakdown Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <button
                type="button"
                onClick={() => setOpenBreakdown(openBreakdown === "ADVANCE" ? null : "ADVANCE")}
                className="w-full flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Active Advance Orders ({overview.obligationBreakdowns.advances.activeCount})
                  </p>
                  <p className="text-lg font-black text-[#0B1F40] mt-0.5 tabular-nums">
                    {formatPaise(overview.obligationBreakdowns.advances.activeRemainingPaise)} due
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Historical Collected: {formatPaise(overview.obligationBreakdowns.advances.historicalReceivedPaise)}
                  </p>
                </div>
                {openBreakdown === "ADVANCE" ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
              </button>
            </div>

            {/* Credit / Receivables Breakdown Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <button
                type="button"
                onClick={() => setOpenBreakdown(openBreakdown === "CREDIT" ? null : "CREDIT")}
                className="w-full flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Active Credit &amp; Receivables ({overview.obligationBreakdowns.credits.activeCount})
                  </p>
                  <p className="text-lg font-black text-[#0B1F40] mt-0.5 tabular-nums">
                    {formatPaise(overview.obligationBreakdowns.credits.activeRemainingPaise)} due
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Credit Collected: {formatPaise(overview.obligationBreakdowns.credits.historicalCollectedPaise)}
                  </p>
                </div>
                {openBreakdown === "CREDIT" ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
              </button>
            </div>

            {/* EMI Breakdown Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <button
                type="button"
                onClick={() => setOpenBreakdown(openBreakdown === "EMI" ? null : "EMI")}
                className="w-full flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Active EMI Plans ({overview.obligationBreakdowns.emis.activeCount})
                  </p>
                  <p className="text-lg font-black text-[#0B1F40] mt-0.5 tabular-nums">
                    {formatPaise(overview.obligationBreakdowns.emis.activeRemainingPaise)} due
                  </p>
                  <p className="text-[11px] text-slate-500">
                    EMI Collected: {formatPaise(overview.obligationBreakdowns.emis.historicalCollectedPaise)}
                  </p>
                </div>
                {openBreakdown === "EMI" ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
              </button>
            </div>
          </div>

          {openBreakdown && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-[#0B1F40]">
                  {openBreakdown === "ADVANCE"
                    ? "Active Advance Orders Breakdown"
                    : openBreakdown === "CREDIT"
                    ? "Active Credit & Outstanding Invoices Breakdown"
                    : "Active EMI Plans Breakdown"}
                </h3>
                <Link
                  href={
                    openBreakdown === "ADVANCE"
                      ? "/admin/finance/advances"
                      : openBreakdown === "CREDIT"
                      ? "/admin/finance/invoices"
                      : "/admin/finance/credit-emi"
                  }
                  className="text-[11px] font-bold text-[#124BFF] hover:underline"
                >
                  Open Full Register →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Customer</th>
                      <th className="py-2 pr-3">Timeline / Due</th>
                      <th className="py-2 pr-3 text-right">Collected</th>
                      <th className="py-2 pr-3 text-right">Outstanding</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {openBreakdown === "ADVANCE" &&
                      (overview.obligationBreakdowns.advances.items.length === 0 ? (
                        <tr><td colSpan={6} className="py-4 text-center text-slate-400">No active unpaid advance orders.</td></tr>
                      ) : (
                        overview.obligationBreakdowns.advances.items.map((a) => (
                          <tr key={a.id}>
                            <td className="py-2 pr-3 font-mono font-bold text-[#124BFF]">{a.advanceNumber}</td>
                            <td className="py-2 pr-3 font-semibold text-slate-800">{a.customerName}</td>
                            <td className="py-2 pr-3 text-slate-500">{a.nextDueDate}</td>
                            <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{formatPaise(a.receivedPaise)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums font-bold text-slate-900">{formatPaise(a.balancePaise)}</td>
                            <td className="py-2 text-right text-[10px] font-bold text-slate-600">{a.status}</td>
                          </tr>
                        ))
                      ))}
                    {openBreakdown === "CREDIT" &&
                      (overview.obligationBreakdowns.credits.items.length === 0 ? (
                        <tr><td colSpan={6} className="py-4 text-center text-slate-400">No active unpaid credit/receivable invoices.</td></tr>
                      ) : (
                        overview.obligationBreakdowns.credits.items.map((i) => (
                          <tr key={i.id}>
                            <td className="py-2 pr-3 font-mono font-bold text-[#124BFF]">{i.invoiceNumber}</td>
                            <td className="py-2 pr-3 font-semibold text-slate-800">{i.customerName}</td>
                            <td className="py-2 pr-3 text-slate-500">{i.dueDate}</td>
                            <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{formatPaise(i.paidPaise)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums font-bold text-slate-900">{formatPaise(i.balancePaise)}</td>
                            <td className="py-2 text-right text-[10px] font-bold text-slate-600">{i.status}</td>
                          </tr>
                        ))
                      ))}
                    {openBreakdown === "EMI" &&
                      (overview.obligationBreakdowns.emis.items.length === 0 ? (
                        <tr><td colSpan={6} className="py-4 text-center text-slate-400">No active unpaid EMI plans.</td></tr>
                      ) : (
                        overview.obligationBreakdowns.emis.items.map((e) => (
                          <tr key={e.id}>
                            <td className="py-2 pr-3 font-mono font-bold text-[#124BFF]">{e.emiNumber}</td>
                            <td className="py-2 pr-3 font-semibold text-slate-800">{e.customerName}</td>
                            <td className="py-2 pr-3 text-slate-500">{e.nextDueDate} ({e.paidInstalments}/{e.totalInstalments})</td>
                            <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{formatPaise(e.collectedPaise)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums font-bold text-slate-900">{formatPaise(e.remainingPaise)}</td>
                            <td className="py-2 text-right text-[10px] font-bold text-slate-600">{e.status}</td>
                          </tr>
                        ))
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Payment-Mode Source Breakdown Bar */}
          {fin && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-bold text-[#0B1F40]">Collection Source Breakdown:</span>
              <div className="flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
                <span>UPI / QR: <strong>{formatPaise(fin.paymentMethodsBreakdown.upiPaise)}</strong></span>
                <span>Bank Transfer: <strong>{formatPaise(fin.paymentMethodsBreakdown.bankPaise)}</strong></span>
                <span>Cash: <strong>{formatPaise(fin.paymentMethodsBreakdown.cashPaise)}</strong></span>
                <span>Card: <strong>{formatPaise(fin.paymentMethodsBreakdown.cardPaise)}</strong></span>
                <span>Cheque: <strong>{formatPaise(fin.paymentMethodsBreakdown.chequePaise)}</strong></span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Payments / Transactions */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#0B1F40]">Recent Payment Transactions</h2>
              <p className="text-[11px] text-slate-400">Actual recorded collections</p>
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                placeholder="Search payments..."
                className="h-8 pl-8 pr-3 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No payment transactions recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {filteredTransactions.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-[#0B1F40]">
                      {p.customerName} · <span className="font-mono text-slate-500">{p.paymentNumber}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {p.paymentDate} · {p.paymentMode} {p.invoiceNumber ? `· ${p.invoiceNumber}` : ""}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatPaise(p.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Sidebar: Inquiries, Events, Lead Funnel */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0B1F40] flex items-center gap-1.5">
                <MessageSquare size={15} className="text-[#124BFF]" /> Recent Inquiries
              </h2>
              <Link href="/admin/inquiries" className="text-[11px] font-bold text-[#124BFF]">
                View all
              </Link>
            </div>
            {(overview?.recentInquiries || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No website inquiries yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {overview!.recentInquiries.map((inq) => (
                  <div key={inq.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-bold text-[#0B1F40]">{inq.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{inq.services.join(", ") || "Consultation"}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0B1F40] flex items-center gap-1.5">
                <Calendar size={15} className="text-violet-600" /> Upcoming Events
              </h2>
              <Link href="/admin/calendar" className="text-[11px] font-bold text-[#124BFF]">
                Calendar
              </Link>
            </div>
            {(overview?.upcomingEvents || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No scheduled events.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {overview!.upcomingEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-bold text-[#0B1F40]">{ev.title}</p>
                    <p className="text-[11px] text-slate-500">{ev.eventDate}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#0B1F40] flex items-center gap-1.5">
              <TrendingUp size={15} className="text-emerald-600" /> Lead Pipeline
            </h2>
            <div className="space-y-2 text-xs">
              {(overview?.leadFunnel || []).map((st) => (
                <div key={st.stage} className="flex items-center justify-between">
                  <span className="text-slate-600">{st.stage}</span>
                  <span className="font-mono font-bold text-[#0B1F40]">{st.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Active Projects Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#0B1F40]">Projects</h2>
          <Link href="/admin/projects" className="text-xs font-bold text-[#124BFF]">
            Manage Projects
          </Link>
        </div>
        {realProjects.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No projects created yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {realProjects.slice(0, 6).map((p) => (
              <Link
                key={p.id}
                href={`/admin/projects/${p.id}`}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#124BFF]/40 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[11px] text-slate-400">{p.code}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#124BFF]">
                    {p.status}
                  </span>
                </div>
                <p className="font-bold text-[#0B1F40]">{p.name}</p>
                <p className="text-slate-500 mt-0.5">{p.customerName}</p>
                <p className="font-mono font-bold text-slate-700 mt-2">
                  {formatPaise(p.agreedValuePaise)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      <TransactionDrawer transaction={selectedTxn} onClose={() => setSelectedTxn(null)} />
      <QuickActionModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        onSuccess={loadDashboard}
      />
    </div>
  );
}
