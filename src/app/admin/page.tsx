"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  CreditCard,
  UserPlus,
  Receipt,
  Clock,
  Calendar,
  MessageSquare,
  Sparkles,
  Search,
  Users,
  FolderGit2,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { BusinessLine, DateRangePreset, Transaction, ProjectEntity, formatPaise } from "@/types/admin";
import {
  MOCK_TRANSACTIONS,
  MOCK_INQUIRIES,
  MOCK_CALENDAR_EVENTS,
  MOCK_ACTIVITIES,
  MOCK_LEAD_FUNNEL,
  MOCK_WORKERS,
  getFilteredMetrics,
  formatINR,
} from "@/data/admin-mock-data";
import { getMasterDataOperationalMetrics, MasterDataMetrics } from "@/lib/data/dashboard-metrics";
import { getProjects } from "@/lib/data/projects";
import { KpiCard } from "@/components/admin/dashboard/kpi-card";
import { RevenueChart } from "@/components/admin/dashboard/revenue-chart";
import { PaymentDonutChart } from "@/components/admin/dashboard/payment-donut-chart";
import { TransactionDrawer } from "@/components/admin/dashboard/transaction-drawer";
import {
  QuickActionModals,
  ModalType,
} from "@/components/admin/dashboard/quick-action-modals";

export default function AdminDashboardPage() {
  const [businessLine, setBusinessLine] = useState<BusinessLine>("COMBINED");
  const [dateRange, setDateRange] = useState<DateRangePreset>("THIS_MONTH");
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [txnSearch, setTxnSearch] = useState("");
  const [sortField, setSortField] = useState<"date" | "amount" | "customerName">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 4;

  const [operationalMetrics, setOperationalMetrics] = useState<MasterDataMetrics | null>(null);
  const [realProjects, setRealProjects] = useState<ProjectEntity[]>([]);

  useEffect(() => {
    async function loadOps() {
      const ops = await getMasterDataOperationalMetrics(businessLine);
      setOperationalMetrics(ops);
      const prjs = await getProjects({ division: businessLine });
      setRealProjects(prjs);
    }
    loadOps();
  }, [businessLine]);

  // Dynamically derive metrics based on active filter
  const metrics = useMemo(() => {
    return getFilteredMetrics(businessLine, dateRange);
  }, [businessLine, dateRange]);

  // Filter & sort transactions by business line & search query
  const filteredTransactions = useMemo(() => {
    const list = MOCK_TRANSACTIONS.filter((t) => {
      const matchLine =
        businessLine === "COMBINED" ? true : t.businessLine === businessLine;
      const matchSearch =
        txnSearch === ""
          ? true
          : t.customerName.toLowerCase().includes(txnSearch.toLowerCase()) ||
            t.reference.toLowerCase().includes(txnSearch.toLowerCase()) ||
            t.invoiceNumber.toLowerCase().includes(txnSearch.toLowerCase());
      return matchLine && matchSearch;
    });

    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === "customerName") {
        comparison = a.customerName.localeCompare(b.customerName);
      } else if (sortField === "amount") {
        comparison = a.amount - b.amount;
      } else {
        comparison = a.date.localeCompare(b.date);
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return list;
  }, [businessLine, txnSearch, sortField, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  const pagedTransactions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, currentPage, pageSize]);

  const toggleSort = (field: "date" | "amount" | "customerName") => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Demonstration Data Banner */}
      <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl flex items-center justify-between gap-3 text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-[#124BFF] flex-shrink-0" />
          <span>
            <strong>Demonstration Workspace:</strong> All financial analytics, invoices, and ledger records are illustrative and computed live from the Phase 1 state model.
          </span>
        </div>
        <span className="hidden md:inline font-mono text-[10px] bg-blue-100 text-[#124BFF] px-2 py-0.5 rounded font-bold">
          PHASE 1 PREVIEW
        </span>
      </div>

      {/* Header Controls (Title, Division Filter, Date Filter, Quick Actions) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F40] tracking-tight">
            Business overview
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor and manage your agency operations from one place.
          </p>
        </div>

        {/* Action Controls Group */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Business Line Switcher (Matching wireframe segmented pill) */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setBusinessLine("COMBINED")}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                businessLine === "COMBINED"
                  ? "bg-white text-[#124BFF] shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setBusinessLine("WEB_DEV")}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                businessLine === "WEB_DEV"
                  ? "bg-white text-[#124BFF] shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Web Development
            </button>
            <button
              type="button"
              onClick={() => setBusinessLine("DIGITAL_MKT")}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                businessLine === "DIGITAL_MKT"
                  ? "bg-white text-[#124BFF] shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Digital Marketing
            </button>
          </div>

          {/* Date Range Selector */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
            className="h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 shadow-xs focus:ring-1 focus:ring-[#124BFF]"
          >
            <option value="THIS_WEEK">This week</option>
            <option value="THIS_MONTH">This month</option>
            <option value="LAST_MONTH">Last month</option>
            <option value="QUARTER">This quarter</option>
            <option value="YEAR">Year to date</option>
            <option value="CUSTOM">Custom date range</option>
          </select>

          {/* Primary Quick Action Button */}
          <button
            type="button"
            onClick={() => setActiveModal("INVOICE")}
            className="h-9 px-4 bg-[#124BFF] hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus size={15} /> Create invoice
          </button>
        </div>
      </div>

      {/* Secondary Quick Actions Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 pb-1">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
          Quick actions:
        </span>
        <button
          type="button"
          onClick={() => setActiveModal("PAYMENT")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors shadow-2xs"
        >
          <CreditCard size={13} className="text-[#124BFF]" /> Record payment
        </button>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors shadow-2xs"
        >
          <UserPlus size={13} className="text-emerald-600" /> Add customer
        </Link>
        <button
          type="button"
          onClick={() => setActiveModal("EXPENSE")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors shadow-2xs"
        >
          <Receipt size={13} className="text-amber-600" /> Record expense
        </button>
      </div>

      {/* Phase 3 Operational Master Data KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link href="/admin/customers" className="p-3.5 bg-white hover:bg-slate-50 transition-colors rounded-xl border border-slate-200/80 shadow-2xs group">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Master Clients</span>
            <Users size={14} className="text-[#124BFF]" />
          </div>
          <div className="text-xl font-extrabold text-[#0B1F40] tabular-nums">
            {operationalMetrics?.totalCustomers ?? 5}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold">{operationalMetrics?.activeCustomers ?? 5} Active Accounts</span>
        </Link>

        <Link href="/admin/projects" className="p-3.5 bg-white hover:bg-slate-50 transition-colors rounded-xl border border-slate-200/80 shadow-2xs group">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Delivery</span>
            <FolderGit2 size={14} className="text-blue-600" />
          </div>
          <div className="text-xl font-extrabold text-[#0B1F40] tabular-nums">
            {operationalMetrics?.activeProjects ?? 3}
          </div>
          <span className="text-[10px] text-blue-600 font-semibold">{operationalMetrics?.completedProjects ?? 1} Delivered</span>
        </Link>

        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Contracted Pipeline</span>
            <TrendingUp size={14} className="text-purple-600" />
          </div>
          <div className="text-xl font-extrabold text-[#0B1F40] tabular-nums">
            {operationalMetrics?.formattedAgreedValue ?? "₹4,20,000"}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Distinct from revenue</span>
        </div>

        <Link href="/admin/management/workers" className="p-3.5 bg-white hover:bg-slate-50 transition-colors rounded-xl border border-slate-200/80 shadow-2xs group">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Internal Engineers</span>
            <UserCheck size={14} className="text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-[#0B1F40] tabular-nums">
            {operationalMetrics?.activeWorkers ?? 3}
          </div>
          <span className="text-[10px] text-slate-500 font-semibold">Active Roster</span>
        </Link>
      </div>

      {/* 4 Primary Financial KPI Cards (Exact Wireframe Geometry) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total revenue"
          value={formatINR(metrics.totalRevenue)}
          trend="+12.5%"
          trendDirection="up"
        />
        <KpiCard
          title="Collections"
          value={formatINR(metrics.collections)}
          trend="+9.2%"
          trendDirection="up"
        />
        <KpiCard
          title="Outstanding"
          value={formatINR(metrics.outstanding)}
          subtext={`${metrics.overdueCount} overdue`}
          subtextTone="danger"
        />
        <KpiCard
          title="Net profit"
          value={formatINR(metrics.netProfit)}
          trend="+10.4%"
          trendDirection="up"
        />
      </div>

      {/* Secondary Financial Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Advances Received
          </span>
          <div className="text-base font-bold text-[#0B1F40] tabular-nums mt-0.5">
            {formatINR(metrics.advanceReceived)}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold">Active milestone orders</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Credit Outstanding
          </span>
          <div className="text-base font-bold text-[#0B1F40] tabular-nums mt-0.5">
            {formatINR(metrics.creditOutstanding)}
          </div>
          <span className="text-[10px] text-amber-600 font-semibold">Aging: 0–30 days</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            EMI Due
          </span>
          <div className="text-base font-bold text-[#0B1F40] tabular-nums mt-0.5">
            {formatINR(metrics.emiOutstanding)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">1 plan in schedule</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Total Refunds
          </span>
          <div className="text-base font-bold text-[#0B1F40] tabular-nums mt-0.5">
            {formatINR(metrics.refundsTotal)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Reversed in books</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Total Expenses
          </span>
          <div className="text-base font-bold text-[#0B1F40] tabular-nums mt-0.5">
            {formatINR(metrics.totalExpenses)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Direct &amp; overhead</span>
        </div>
      </div>

      {/* 2x2 Core Analytical Grid (Charts & Lists) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Revenue vs Collections Dual Bar Chart (Span 2) */}
        <div className="lg:col-span-2">
          <RevenueChart data={metrics.revenueChartData} />
        </div>

        {/* Right Column: Payment Methods Donut Chart (Span 1) */}
        <div>
          <PaymentDonutChart data={metrics.paymentMethods} />
        </div>
      </div>

      {/* Bottom 2x2: Recent Transactions & Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions Table (Span 2) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Recent transactions</h3>
              <p className="text-[11px] text-slate-400">Click any row to view ledger details</p>
            </div>

            {/* Quick table search */}
            <div className="relative w-full sm:w-48">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filter transactions..."
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                className="w-full h-7 pl-7 pr-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
              />
            </div>
          </div>

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                  <th
                    className="py-2.5 px-3 cursor-pointer hover:text-slate-700 transition-colors"
                    onClick={() => toggleSort("customerName")}
                  >
                    Customer {sortField === "customerName" ? (sortOrder === "asc" ? "↑" : "↓") : ""}
                  </th>
                  <th className="py-2.5 px-3">Division</th>
                  <th
                    className="py-2.5 px-3 text-right cursor-pointer hover:text-slate-700 transition-colors"
                    onClick={() => toggleSort("amount")}
                  >
                    Amount {sortField === "amount" ? (sortOrder === "asc" ? "↑" : "↓") : ""}
                  </th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedTransactions.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTxn(t)}
                    className="hover:bg-slate-50/70 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800 group-hover:text-[#124BFF] transition-colors">
                        {t.customerName}
                      </div>
                      <span className="text-[10px] text-slate-400">{t.reference}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {t.businessLine === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#0B1F40] tabular-nums">
                      {formatINR(t.amount)}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {t.method.replace("_", " ")}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : t.status === "PENDING"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Showing {filteredTransactions.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, filteredTransactions.length)} of {filteredTransactions.length} records
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                Prev
              </button>
              <span className="font-bold text-[#0B1F40]">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Needs Attention Panel (Exact wireframe right-bottom item) */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-[#0B1F40]">Needs attention</h3>
            <p className="text-[11px] text-slate-400">Actionable priority events and reminders</p>
          </div>

          <div className="divide-y divide-slate-100 py-2">
            {metrics.attentionItems.map((item) => (
              <div key={item.label} className="py-3 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  {item.label}
                </span>
                <span
                  className={`text-sm font-extrabold tabular-nums px-2 py-0.5 rounded-md ${
                    item.tone === "danger"
                      ? "text-rose-600 bg-rose-50"
                      : item.tone === "warning"
                      ? "text-amber-600 bg-amber-50"
                      : item.tone === "info"
                      ? "text-blue-600 bg-blue-50"
                      : "text-emerald-600 bg-emerald-50"
                  }`}
                >
                  {item.count}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            All reminders synced with 2-day lead alert configuration.
          </div>
        </div>
      </div>

      {/* Business Operations: Projects & Leads Pipeline Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Projects Tracker */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Active projects delivery</h3>
              <p className="text-[11px] text-slate-400">Milestone completion &amp; target dates</p>
            </div>
            <span className="text-xs font-semibold text-[#124BFF]">
              {realProjects.length} Active
            </span>
          </div>

          <div className="space-y-3">
            {realProjects.slice(0, 4).map((prj) => (
              <Link
                key={prj.id}
                href={`/admin/projects/${prj.id}`}
                className="block p-3 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors bg-slate-50/50 group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-[#124BFF] mr-1.5">{prj.code}</span>
                    <span className="text-xs font-bold text-[#0B1F40] group-hover:text-[#124BFF] transition-colors mr-2">
                      {prj.name}
                    </span>
                    <span className="text-[10px] text-slate-400">({prj.customerName})</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    prj.status === "COMPLETED" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-[#124BFF]"
                  }`}>
                    {prj.status}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                  <span>Target: {prj.expectedCompletionDate}</span>
                  <span className="font-semibold text-slate-700 tabular-nums">Contracted: {formatPaise(prj.agreedValuePaise)}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Calendar & Upcoming Engagements */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F40]">Upcoming schedule</h3>
                <p className="text-[11px] text-slate-400">Meetings, shoots &amp; reviews</p>
              </div>
              <Calendar size={16} className="text-slate-400" />
            </div>

            <div className="space-y-2.5">
              {MOCK_CALENDAR_EVENTS.slice(0, 3).map((ev) => (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/40 flex items-start gap-2.5"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#124BFF] flex items-center justify-center font-bold text-xs flex-shrink-0">
                    <Clock size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {ev.date} at {ev.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 mt-3 flex justify-between items-center text-xs">
            <span className="text-slate-400 text-[11px]">Synced with CRM</span>
            <span className="text-[#124BFF] font-semibold cursor-pointer hover:underline">
              View Calendar →
            </span>
          </div>
        </div>
      </div>

      {/* Website Inquiries & Leads Strip */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <MessageSquare size={16} className="text-[#124BFF]" />
            <div>
              <h3 className="text-sm font-bold text-[#0B1F40]">Recent website inquiries</h3>
              <p className="text-[11px] text-slate-400">Direct intake from public consultation forms</p>
            </div>
          </div>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            {MOCK_INQUIRIES.length} Ingested
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {MOCK_INQUIRIES.map((inq) => (
            <div
              key={inq.id}
              className="p-3.5 rounded-xl border border-slate-200/70 bg-slate-50/30 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-slate-900">{inq.name}</span>
                  <span className="text-[10px] text-slate-400">{inq.country}</span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium mb-2">
                  {inq.businessName || "Private Enquiry"}
                </p>
                <p className="text-[11px] text-slate-600 line-clamp-2 italic mb-2">
                  &ldquo;{inq.message}&rdquo;
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">{inq.budgetRange}</span>
                <span className="font-bold text-[#124BFF] hover:underline cursor-pointer">
                  Convert to Lead →
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Operations Analytics: Funnel, Payouts & Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lead Conversion Funnel */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
          <div className="pb-3 border-b border-slate-100 mb-3">
            <h3 className="text-sm font-bold text-[#0B1F40]">Lead conversion funnel</h3>
            <p className="text-[11px] text-slate-400">Prospect flow from inquiry to onboarding</p>
          </div>
          <div className="space-y-2.5">
            {MOCK_LEAD_FUNNEL.map((stage) => (
              <div key={stage.stage} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">{stage.stage}</span>
                  <span className="text-slate-500 font-medium">{stage.count} leads ({stage.conversionRate}%)</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#124BFF] rounded-full transition-all"
                    style={{ width: `${stage.conversionRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Worker Payout Summary */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-100 mb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Worker payout summary</h3>
              <p className="text-[11px] text-slate-400">Monthly payroll liabilities and pending disbursements</p>
            </div>
            <div className="space-y-2.5">
              {MOCK_WORKERS.map((w) => (
                <div key={w.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#0B1F40]">{w.name}</p>
                    <p className="text-[10px] text-slate-400">{w.role}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-800 tabular-nums">{formatINR(w.monthlySalary)}/mo</p>
                    <p className={`text-[10px] font-semibold ${w.pendingPayout > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                      {w.pendingPayout > 0 ? `Pending: ${formatINR(w.pendingPayout)}` : "Settled"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex justify-between items-center">
            <span>Total Monthly Payroll: {formatINR(170000)}</span>
            <span className="text-[#124BFF] font-semibold">Payroll Settings →</span>
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
          <div className="pb-3 border-b border-slate-100 mb-3">
            <h3 className="text-sm font-bold text-[#0B1F40]">Recent activity timeline</h3>
            <p className="text-[11px] text-slate-400">Audit-logged operations and transactions</p>
          </div>
          <div className="space-y-3">
            {MOCK_ACTIVITIES.map((act) => (
              <div key={act.id} className="flex items-start gap-2.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-[#124BFF] mt-1.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-800">{act.title}</p>
                    <span className="text-[10px] text-slate-400">{act.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{act.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction Detail Slide-out Drawer */}
      <TransactionDrawer
        transaction={selectedTxn}
        onClose={() => setSelectedTxn(null)}
      />

      {/* Interactive Quick Action Modals */}
      <QuickActionModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}
