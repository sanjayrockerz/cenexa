"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Bell, BriefcaseBusiness, CalendarDays, ChevronDown, CircleDollarSign, CreditCard, Menu, RefreshCw, WalletCards, WalletMinimal } from "lucide-react";
import type { BusinessLine, ProjectEntity } from "@/types/admin";
import { formatPaise } from "@/types/admin";
import { getDashboardBootstrapData, getDashboardSecondaryData } from "@/lib/data/dashboard-bootstrap";
import { getSystemAlerts } from "@/lib/data/alerts";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import type { DashboardCashAnalytics } from "@/lib/admin-controls/dashboard-cash-analytics";
import { DashboardFinancialIntelligence } from "@/components/admin/dashboard/financial-intelligence";

type OverviewData = Awaited<ReturnType<typeof getDashboardBootstrapData>>["overview"];
const divisionLabels: Record<BusinessLine, string> = { COMBINED: "Combined", WEB_DEV: "Web Development", DIGITAL_MKT: "Digital Marketing" };
const formatDate = (value?: string) => { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };

function Panel({ title, subtitle, children, action }: { title: string; subtitle: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <section className="admin-dashboard-panel"><div className="admin-dashboard-panel__heading"><div><h2>{title}</h2><p>{subtitle}</p></div>{action}</div>{children}</section>;
}
function FundsMovement({ financial }: { financial: OverviewData["financialMetrics"] }) {
  const cells = [{ label: "Bank Transfer / UPI", icon: <CreditCard size={15} />, net: financial.bankNetMovementPaise, in: financial.bankInflowPaise, out: financial.bankOutflowPaise, tone: "blue" }, { label: "Cash", icon: <WalletMinimal size={15} />, net: financial.cashNetMovementPaise, in: financial.cashInflowPaise, out: financial.cashOutflowPaise, tone: "mint" }];
  return <Panel title="Funds Movement" subtitle=""><div className="grid grid-cols-1 gap-3 md:grid-cols-3">{cells.map((cell) => <div key={cell.label} className="min-w-0 border-r border-[#edf0f6] pr-3 last:border-0"><div className="flex items-center gap-2 text-[13px] font-semibold text-[#344054]"><span className={cell.tone === "blue" ? "text-[#155DFC]" : "text-[#16A34A]"}>{cell.icon}</span>{cell.label}</div><p className="mt-1 whitespace-nowrap text-[20px] font-bold text-[#101828] tabular-nums">{formatPaise(cell.net)}</p><div className="mt-2 grid gap-1 text-[12px] font-medium tabular-nums sm:grid-cols-2"><span className="text-[#15803D]">Received {formatPaise(cell.in)}</span><span className="text-[#B91C1C]">Paid {formatPaise(cell.out)}</span></div></div>)}<div className="min-w-0"><p className="text-[13px] font-semibold text-[#344054]">Net Movement</p><p className="mt-1 whitespace-nowrap text-[20px] font-bold text-[#101828] tabular-nums">{formatPaise(financial.combinedNetMovementPaise)}</p><div className="mt-2 grid gap-1 text-[12px] font-medium tabular-nums sm:grid-cols-2"><span className="text-[#15803D]">Received {formatPaise(financial.bankInflowPaise + financial.cashInflowPaise)}</span><span className="text-[#B91C1C]">Paid {formatPaise(financial.bankOutflowPaise + financial.cashOutflowPaise)}</span></div></div></div></Panel>;
}

function ProjectActivity({ projects }: { projects: ProjectEntity[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const overdue = projects.filter((project) => project.status !== "COMPLETED" && (project.milestones || []).some((milestone) => milestone.status !== "COMPLETED" && milestone.targetDate < today)).length;
  const completed = projects.filter((project) => project.status === "COMPLETED").length;
  const inProgress = projects.length - completed - overdue;
  const rows = [{ label: "Total Projects", value: projects.length, icon: <BriefcaseBusiness size={14} />, tone: "text-[#155DFC]" }, { label: "In Progress", value: inProgress, icon: <span className="size-2 rounded-full bg-[#16A34A]" />, tone: "text-[#16A34A]" }, { label: "Completed", value: completed, icon: <span className="size-2 rounded-full bg-[#155DFC]" />, tone: "text-[#155DFC]" }, { label: "Overdue", value: overdue, icon: <span className="size-2 rounded-full bg-[#dc2626]" />, tone: "text-[#dc2626]" }];
  return <Panel title="Projects" subtitle="" action={<Link prefetch={false} className="text-[13px] font-semibold text-[#155DFC]" href="/admin/projects">View All ?</Link>}><div className="divide-y divide-[#edf0f6]">{rows.map((row) => <div key={row.label} className="flex min-h-[38px] items-center justify-between gap-3 text-[13px] text-[#344054]"><span className="flex items-center gap-2"><span className={row.tone}>{row.icon}</span>{row.label}</span><b className="text-[14px] font-semibold tabular-nums text-[#101828]">{row.value}</b></div>)}</div></Panel>;
}

function PaymentObligations({ financial, expensePayablePaise }: { financial: OverviewData["financialMetrics"]; expensePayablePaise: number; legacyReferralPaise: number }) {
  const rows = [{ label: "Customer Receivables", value: financial.totalOutstandingPaise, icon: <CircleDollarSign size={14} />, tone: "text-[#16A34A]", href: "/admin/finance/invoices" }, { label: "Contractor Payables", value: financial.outstandingWorkerLiabilityPaise, icon: <BriefcaseBusiness size={14} />, tone: "text-[#155DFC]", href: "/admin/finance/payroll" }, ...(expensePayablePaise > 0 ? [{ label: "Expense Payables", value: expensePayablePaise, icon: <WalletCards size={14} />, tone: "text-[#F97316]", href: "/admin/finance/expenses" }] : [])];
  return <Panel title="Payment Obligations" subtitle="Verified outstanding balances"><div className="divide-y divide-[#edf0f6]">{rows.map((row) => <Link prefetch={false} key={row.label} href={row.href} className="flex min-h-[38px] items-center justify-between gap-4 text-[13px] font-medium text-[#344054] hover:text-[#155DFC]"><span className="flex items-center gap-2"><span className={row.tone}>{row.icon}</span>{row.label}</span><b className="whitespace-nowrap text-[14px] font-semibold text-[#101828] tabular-nums">{formatPaise(row.value)}</b></Link>)}</div></Panel>;
}

function DashboardActivity({ overview }: { overview: OverviewData }) {
  const rows = [...overview.recentTransactions.map((transaction) => ({ id: transaction.id, title: `${transaction.customerName || "Customer"} — Customer payment`, meta: `${transaction.paymentMode === "CASH" ? "Cash" : "Bank Transfer / UPI"} · ${formatDate(transaction.paymentDate)}`, amount: transaction.amountPaise, direction: "in" as const, href: "/admin/finance/payments" })), ...overview.recentExpenses.map((expense) => ({ id: expense.id, title: `${expense.vendorName} — Expense settlement`, meta: `${expense.paymentMode === "CASH" ? "Cash" : "Bank Transfer / UPI"} · ${formatDate(expense.expenseDate)}`, amount: expense.paidPaise, direction: "out" as const, href: "/admin/finance/expenses" })), ...overview.recentRefunds.map((refund) => ({ id: refund.id, title: `${refund.customerName} — Customer refund`, meta: `${refund.refundMode === "CASH" ? "Cash" : "Bank Transfer / UPI"} · ${formatDate(refund.processedAt)}`, amount: refund.refundAmountPaise, direction: "out" as const, href: "/admin/finance/reports" }))].slice(0, 4);
  return <Panel title="Recent Transactions" subtitle="Latest financial activity" action={<Link prefetch={false} className="text-[13px] font-bold text-[#155DFC]" href="/admin/finance/payments">View Ledger →</Link>}><div className="divide-y divide-[#edf0f6]">{rows.length ? rows.map((row) => <Link prefetch={false} key={row.id} href={row.href} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0"><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${row.direction === "in" ? "bg-[#e7f8ef] text-[#16A34A]" : "bg-[#fff0f0] text-[#ef4444]"}`}>{row.direction === "in" ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}</span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-bold text-[#344054]">{row.title}</span><span className="block text-[12px] text-[#98a2b3]">{row.meta}</span></span><b className={`text-[14px] tabular-nums ${row.direction === "in" ? "text-[#15803D]" : "text-[#B91C1C]"}`}>{row.direction === "in" ? "+" : "−"}{formatPaise(row.amount)}</b></Link>) : <p className="py-5 text-center text-[13px] text-[#98a2b3]">No recorded transactions.</p>}</div></Panel>;
}

export function AdminDashboardClient({ initialOverview, initialError }: { initialOverview: OverviewData | null; initialError?: string }) {
  const [businessLine, setBusinessLine] = useState<BusinessLine>("COMBINED"); const [datePreset, setDatePreset] = useState<AdminDatePreset>("THIS_MONTH"); const [dateFrom, setDateFrom] = useState(""); const [dateTo, setDateTo] = useState(""); const [overview, setOverview] = useState<OverviewData | null>(initialOverview); const [cashAnalytics, setCashAnalytics] = useState<DashboardCashAnalytics | null>(null); const [projects, setProjects] = useState<ProjectEntity[]>(initialOverview?.projects || []); const [expensePayablePaise, setExpensePayablePaise] = useState(0); const [legacyReferralPaise, setLegacyReferralPaise] = useState(0); const [loading, setLoading] = useState(!initialOverview); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState<string | null>(initialError || null); const [activeAlerts, setActiveAlerts] = useState(0);
  const dashboardRequest = useRef(0);
  const firstClientEffect = useRef(true);
  const selectedRange = useMemo(() => { try { return normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }); } catch { return {}; } }, [datePreset, dateFrom, dateTo]);
  const loadDashboard = useCallback(async () => {
    const request = ++dashboardRequest.current;
    setLoading(true);
    setError(null);
    setCashAnalytics(null);
    try {
      const { overview: data } = await getDashboardBootstrapData(businessLine, selectedRange);
      if (request !== dashboardRequest.current) return;
      setOverview(data);
      setProjects(data.projects);
      setLoading(false);

      try {
        const secondary = await getDashboardSecondaryData(businessLine, selectedRange);
        if (request !== dashboardRequest.current) return;
        setCashAnalytics(secondary.cashAnalytics);
        setExpensePayablePaise(secondary.expensePayablePaise);
        setLegacyReferralPaise(secondary.legacyReferralPaise);
      } catch {
        if (request === dashboardRequest.current) setError("Some dashboard summaries could not be loaded. Use Refresh to try again.");
      }
    } catch (err) {
      if (request === dashboardRequest.current) setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      if (request === dashboardRequest.current) setLoading(false);
    }
  }, [businessLine, selectedRange]);
  useEffect(() => {
    if (firstClientEffect.current) {
      firstClientEffect.current = false;
      if (initialOverview) {
        const request = ++dashboardRequest.current;
        void getDashboardSecondaryData(businessLine, selectedRange).then((secondary) => {
          if (request !== dashboardRequest.current) return;
          setCashAnalytics(secondary.cashAnalytics);
          setExpensePayablePaise(secondary.expensePayablePaise);
          setLegacyReferralPaise(secondary.legacyReferralPaise);
        }).catch(() => {
          if (request === dashboardRequest.current) setError("Some dashboard summaries could not be loaded. Use Refresh to try again.");
        });
        return;
      }
    }
    void loadDashboard();
  }, [businessLine, initialOverview, loadDashboard, selectedRange]);
  useEffect(() => { const timer = window.setTimeout(() => { void getSystemAlerts().then((alerts) => setActiveAlerts(alerts.totalActiveCount)).catch(() => { /* notification panel remains available on demand */ }); }, 1200); return () => window.clearTimeout(timer); }, []);
  const rangeError = useMemo(() => { try { normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }); return ""; } catch (err) { return err instanceof Error ? err.message : "Invalid date range."; } }, [datePreset, dateFrom, dateTo]); const fin = overview?.financialMetrics; const refresh = async () => { if (refreshing) return; setRefreshing(true); try { await loadDashboard(); } finally { setRefreshing(false); } };
  return <div className="admin-dashboard"><header className="admin-dashboard-header"><div className="flex min-w-0 items-center gap-3"><button type="button" className="rounded-lg p-2 text-[#667085] hover:bg-[#edf3ff] lg:hidden" aria-label="Open dashboard menu" onClick={() => window.dispatchEvent(new Event("cenexa:open-admin-mobile-nav"))}><Menu size={18} /></button><div><h1 className="text-[26px] font-bold tracking-[-.035em] text-[#101828]">Dashboard</h1><p className="text-[13px] text-[#667085]">Your business at a glance</p></div></div><div className="flex flex-wrap items-center justify-end gap-2"><label><span className="sr-only">Business division</span><select value={businessLine} onChange={(event) => setBusinessLine(event.target.value as BusinessLine)} className="h-9 w-[160px] rounded-[9px] border border-[#e4e8f1] bg-white px-2.5 text-[13px] font-semibold text-[#344054] outline-none focus:border-[#155DFC]"><option value="COMBINED">Combined</option><option value="WEB_DEV">Web Development</option><option value="DIGITAL_MKT">Digital Marketing</option></select></label><label className="relative"><span className="sr-only">Date range</span><CalendarDays size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#667085]" /><select value={datePreset} onChange={(event) => setDatePreset(event.target.value as AdminDatePreset)} className="h-9 w-[136px] appearance-none rounded-[9px] border border-[#e4e8f1] bg-white pl-7 pr-7 text-[13px] font-semibold text-[#344054] outline-none focus:border-[#155DFC]"><option value="ALL">All Time</option><option value="TODAY">Today</option><option value="THIS_WEEK">This Week</option><option value="THIS_MONTH">This Month</option><option value="CUSTOM">Custom Range</option></select><ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#667085]" /></label><button type="button" onClick={() => void refresh()} disabled={refreshing} className="rounded-lg p-2 text-[#667085] hover:bg-[#edf3ff] hover:text-[#155DFC]" aria-label="Refresh dashboard"><RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /></button><Link prefetch={false} href="/admin/system/notifications" className="relative rounded-lg p-2 text-[#667085] hover:bg-[#edf3ff] hover:text-[#155DFC]" aria-label={`Notifications${activeAlerts ? `, ${activeAlerts} active` : ""}`}><Bell size={15} />{activeAlerts > 0 && <span className="absolute right-0.5 top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[#ef4444] px-0.5 text-[12px] font-bold text-white">{activeAlerts}</span>}</Link><span className="grid h-8 w-8 place-items-center rounded-full bg-[#155DFC] text-[14px] font-extrabold text-white">C</span></div></header><div className="admin-dashboard-content"><div className="flex min-h-4 items-center justify-between">{rangeError ? <p role="alert" className="text-[13px] font-semibold text-[#b42318]">{rangeError}</p> : <span className="text-[13px] font-medium text-[#98a2b3]">{datePreset === "THIS_MONTH" ? "Current month" : datePreset === "ALL" ? "All recorded data" : "Selected period"} · {divisionLabels[businessLine]}</span>}{error && <p role="alert" className="text-[13px] font-semibold text-[#b42318]">{error}</p>}</div>{datePreset === "CUSTOM" && <div className="flex flex-wrap gap-2 rounded-[10px] border border-[#e4e8f1] bg-white p-2"><label className="text-[13px] font-semibold text-[#667085]">From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="ml-1 rounded border border-[#e4e8f1] px-2 py-1 text-[13px] text-[#344054]" /></label><label className="text-[13px] font-semibold text-[#667085]">To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="ml-1 rounded border border-[#e4e8f1] px-2 py-1 text-[13px] text-[#344054]" /></label></div>}<DashboardFinancialIntelligence analytics={loading ? null : cashAnalytics} division={businessLine} from={selectedRange.from} to={selectedRange.to} scopeLabel={datePreset === "THIS_MONTH" ? "This Month" : datePreset === "ALL" ? "All Time" : "Selected period"} />{overview && fin && <FundsMovement financial={fin} />}{overview && fin && <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><ProjectActivity projects={projects} /><PaymentObligations financial={fin} expensePayablePaise={expensePayablePaise} legacyReferralPaise={legacyReferralPaise} /></div>}{overview && <div className="grid grid-cols-1 gap-4"><DashboardActivity overview={overview} /></div>}{!overview && !loading && <div className="rounded-[14px] border border-[#e4e8f1] bg-white p-10 text-center text-sm text-[#667085]">No dashboard data is available.</div>}</div></div>;
}
