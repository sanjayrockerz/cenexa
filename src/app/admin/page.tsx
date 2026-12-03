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
