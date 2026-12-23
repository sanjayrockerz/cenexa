"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CustomerEntity,
  ProjectEntity,
  InvoiceEntity,
  PaymentEntity,
  AdvanceOrderEntity,
  RefundEntity,
  formatPaise,
} from "@/types/admin";
import { getCustomerOwnershipBundle } from "@/lib/data/customer-ownership";
import { getAdvanceOrders } from "@/lib/data/advances";
import { getCustomerResponsibilityHistory } from "@/lib/data/agreements";
import { getEmiPlans } from "@/lib/data/credit-emi";
import type { ExtendedExpenseEntity } from "@/lib/data/expenses";
import type { ExtendedReferralPartnerEntity } from "@/lib/data/referrals";
import { getWorkerPayrollLedger } from "@/lib/data/payroll";
import { customerCodeLabel, displayLabel, divisionLabel, paymentMethodLabel } from "@/lib/admin-controls/display-labels";
import {
  ArrowLeft,
  AlertCircle,
  Download,
} from "lucide-react";

type TabKey =
  | "OVERVIEW"
  | "PROJECTS"
  | "INVOICES"
  | "PAYMENTS"
  | "ADVANCES"
  | "REFUNDS"
  | "EXPENSES"



export default function CustomerDetailPage() {
  const params = useParams();
  const customerId = params?.id as string;

  const [customer, setCustomer] = useState<CustomerEntity | null>(null);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [emiPlans, setEmiPlans] = useState<Awaited<ReturnType<typeof getEmiPlans>>>([]);
  const [refunds, setRefunds] = useState<RefundEntity[]>([]);
  const [expenses, setExpenses] = useState<ExtendedExpenseEntity[]>([]);
  const [referrals, setReferrals] = useState<ExtendedReferralPartnerEntity[]>([]);
  const [projectPayroll, setProjectPayroll] = useState<Awaited<ReturnType<typeof getWorkerPayrollLedger>>>([]);
  const [ownershipHistory, setOwnershipHistory] = useState<Record<string, unknown>[]>([]);
  const [advancesLoaded, setAdvancesLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("OVERVIEW");
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const activeCustomerId = customer?.id;

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!customerId) return;
      setLoading(true);
      setCustomer(null);
      setHistoryLoading(true);
      setLoadError(null);
      try {
        const bundle = await getCustomerOwnershipBundle(customerId);
        if (!active) return;
        if (!bundle) {
          setLoading(false);
          return;
        }
        const { customer: c, projects: prjs, invoices: invs, payments: pays, refunds: refs, expenses: exps, referrals: refPartners, projectPayroll: payrollRows } = bundle;
        setCustomer(c);
        setLoading(false);
        if (!active) return;
        setProjects(prjs);
        setInvoices(invs);
        setPayments(pays);
        setRefunds(refs);
        setExpenses(exps);
        setReferrals(refPartners);
        setProjectPayroll(payrollRows);
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Customer details could not be loaded.");
      } finally {
        if (active) { setLoading(false); setHistoryLoading(false); }
      }
    }
    loadData();
    return () => { active = false; };
  }, [customerId]);

  useEffect(() => {
    if (!activeCustomerId) return;
    let active = true;
    void getCustomerResponsibilityHistory(activeCustomerId).then((rows) => {
      if (active) setOwnershipHistory(rows as Record<string, unknown>[]);
    }).catch(() => {
      if (active) setOwnershipHistory([]);
    });
    return () => { active = false; };
  }, [activeCustomerId]);

  useEffect(() => {
    if (!activeCustomerId || activeTab !== "ADVANCES" || advancesLoaded) return;
    let active = true;
    Promise.all([getAdvanceOrders(undefined, activeCustomerId), getEmiPlans("COMBINED", activeCustomerId)])
      .then(([orders, plans]) => {
        if (!active) return;
        setAdvances(orders.filter((item) => item.customerId === activeCustomerId));
        setEmiPlans(plans.filter((item) => item.customerId === activeCustomerId));
        setAdvancesLoaded(true);
      }).catch(() => { if (active) setAdvancesLoaded(true); });
    return () => { active = false; };
  }, [activeCustomerId, activeTab, advancesLoaded]);

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-slate-500">
        Loading customer master record...
      </div>
    );
  }

  if (loadError && !customer) {
    return <div className="mx-auto max-w-lg space-y-3 p-8 text-center" role="alert">
      <AlertCircle size={28} className="mx-auto text-rose-500" />
      <p className="text-sm font-semibold text-slate-800">Customer record could not be loaded</p>
      <p className="text-xs text-slate-600">{loadError}</p>
      <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-[#124BFF] px-4 py-2 text-xs font-bold text-white">Retry</button>
    </div>;
  }

  if (!customer) {
    return (
      <div className="p-8 text-center space-y-3">
        <AlertCircle size={32} className="text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">Customer Not Found</h2>
        <p className="text-xs text-slate-500">
          The requested customer record does not exist or has been removed.
        </p>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#124BFF] text-white text-xs font-bold"
        >
          <ArrowLeft size={14} /> Back to Customer Directory
        </Link>
      </div>
    );
  }


  const grossCollectionsPaise = payments.reduce((sum, payment) => sum + payment.amountPaise, 0);
  const bankCollectionsPaise = payments
    .filter((payment) => ["BANK_TRANSFER", "UPI", "UPI_QR"].includes(payment.paymentMode))
    .reduce((sum, payment) => sum + payment.amountPaise, 0);
  const cashCollectionsPaise = payments
    .filter((payment) => payment.paymentMode === "CASH")
    .reduce((sum, payment) => sum + payment.amountPaise, 0);
  const otherCollectionsPaise = Math.max(0, grossCollectionsPaise - bankCollectionsPaise - cashCollectionsPaise);
  const bankPercent = grossCollectionsPaise ? Math.round(bankCollectionsPaise / grossCollectionsPaise * 100) : 0;
  const cashPercent = grossCollectionsPaise ? Math.round(cashCollectionsPaise / grossCollectionsPaise * 100) : 0;
  const otherPercent = grossCollectionsPaise ? Math.max(0, 100 - bankPercent - cashPercent) : 0;
  const processedRefunds = refunds.filter((refund) => refund.status === "PROCESSED");
  const issuedInvoices = invoices.filter((invoice) => invoice.status !== "CANCELLED" && invoice.status !== "DRAFT");
  const refundOutflowsPaise = processedRefunds.filter((refund) => refund.refundMode !== "CREDIT_NOTE").reduce((sum, refund) => sum + refund.refundAmountPaise, 0);
  const customerDirectExpensesPaise = expenses.filter((expense) => expense.paymentStatus !== "REVERSED").reduce((sum, expense) => sum + expense.amountPaise, 0);
  const contractorCostsPaise = projectPayroll.filter((entry) => entry.entryType === "PROJECT_COMPENSATION" || entry.entryType === "INCENTIVE_ACCRUAL").reduce((sum, entry) => sum + entry.amountPaise, 0);
  const referralCostsPaise = referrals.reduce((sum, referral) => sum + referral.earnedPaise, 0);
  const customerContributionPaise = grossCollectionsPaise - refundOutflowsPaise - customerDirectExpensesPaise - contractorCostsPaise - referralCostsPaise;
  const outstandingPaise = invoices
    .filter((invoice) => invoice.status !== "CANCELLED" && invoice.status !== "DRAFT")
    .reduce((sum, invoice) => sum + invoice.balancePaise, 0);

  return (
      <div className="min-w-0 space-y-4 bg-[#f7f8fc] px-3 py-4 text-[#101b3d] sm:px-5 sm:py-5 lg:px-6">
      {/* Back button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
        >
          <ArrowLeft size={14} /> Back to Customers
        </Link>
        <span className="text-[11px] text-[#124BFF] font-bold bg-blue-50 px-2 py-0.5 rounded">
          {customerCodeLabel(customer.code)}
        </span>
      </div>

      {/* Profile Header Card */}
      <div className="rounded-[12px] border border-[#e0e5f0] bg-white p-4 shadow-[0_6px_16px_rgba(38,56,104,.035)]">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-[11px] bg-[#EAF2FF] text-[#124BFF] font-extrabold text-lg flex items-center justify-center flex-shrink-0">
            {customer.companyName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-lg font-extrabold text-[#0B1F40]">
                {customer.companyName}
              </h1>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                customer.status === "ACTIVE"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}>
                {customer.status === "ACTIVE" ? "Active customer" : displayLabel(customer.status)}
              </span>
            </div>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
              <span>Contact: <strong>{customer.contactPerson}</strong></span><span>{customer.phone}</span><span>{customer.email || "Email not provided"}</span>
            </p>
          </div>
        </div>

        {/* Division Badges */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {customer.businessDivisions.map((d) => (
            <span
              key={d}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                d === "WEB_DEV"
                  ? "bg-blue-50 text-blue-700 border border-blue-100"
                  : "bg-purple-50 text-purple-700 border border-purple-100"
              }`}
            >
              {divisionLabel(d)}
            </span>
          ))}
          <span className="admin-status-badge" data-tone="info">Source · {displayLabel(customer.acquisitionSource || "Unknown")}</span>
        </div>
      </div>

      {historyLoading ? <p role="status" className="rounded-xl bg-white p-5 text-sm text-slate-600">Loading customer activity and financial summary…</p> : loadError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Customer activity could not be loaded. {loadError} <button type="button" onClick={() => window.location.reload()} className="ml-2 font-bold underline">Retry</button></div> : <>
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Customer financial summary">
        <div className="rounded-xl bg-[#dfeaff] p-4"><p className="text-xs font-semibold text-slate-600">Invoices raised</p><p className="mt-2 text-2xl font-extrabold text-[#102447] tabular-nums">{issuedInvoices.length}</p><p className="mt-1 text-xs text-slate-600">Issued value · {formatPaise(issuedInvoices.reduce((sum, invoice) => sum + invoice.totalPaise, 0))}</p></div>
        <div className="rounded-xl bg-[#dcf5e8] p-4"><p className="text-xs font-semibold text-slate-600">Total collections</p><p className="mt-2 text-2xl font-extrabold text-[#102447] tabular-nums">{formatPaise(grossCollectionsPaise)}</p></div>
        <div className="rounded-xl bg-[#ffead9] p-4"><p className="text-xs font-semibold text-slate-600">Outstanding</p><p className="mt-2 text-2xl font-extrabold text-[#102447] tabular-nums">{formatPaise(outstandingPaise)}</p></div>
        <div className="rounded-xl bg-[#eee3ff] p-4"><p className="text-xs font-semibold text-slate-600">Customer contribution</p><p className="mt-2 text-2xl font-extrabold text-[#102447] tabular-nums">{formatPaise(customerContributionPaise)}</p><p className="mt-1 text-xs text-slate-600">Net collections less linked accrued costs</p></div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="Customer cost breakdown">
        <h2 className="text-sm font-bold text-[#0B1F40]">Customer-linked costs and refunds</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div><span className="block text-slate-500">Refunds</span><strong className="mt-1 block text-base tabular-nums text-[#102447]">{formatPaise(refundOutflowsPaise)}</strong></div>
          <div><span className="block text-slate-500">Direct expenses</span><strong className="mt-1 block text-base tabular-nums text-[#102447]">{formatPaise(customerDirectExpensesPaise)}</strong></div>
          <div><span className="block text-slate-500">Contractor costs accrued</span><strong className="mt-1 block text-base tabular-nums text-[#102447]">{formatPaise(contractorCostsPaise)}</strong></div>
          <div><span className="block text-slate-500">Referral commissions accrued</span><strong className="mt-1 block text-base tabular-nums text-[#102447]">{formatPaise(referralCostsPaise)}</strong></div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Contractor costs use project compensation and incentive accrual entries. Payouts are excluded to prevent counting the same cost again.</p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="Customer payment breakdown">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#0B1F40]">Payment Breakdown</h2><p className="mt-1 text-xs text-slate-500">Customer collections by payment method</p></div><div className="text-right"><span className="block text-xs text-slate-500">Total received</span><strong className="text-xl font-bold tabular-nums text-[#0B1F40]">{formatPaise(grossCollectionsPaise)}</strong></div></div>
        {grossCollectionsPaise === 0 ? <p className="mt-4 rounded-lg bg-[#EAF1FF] px-4 py-5 text-sm text-[#475569]">No payments have been recorded for this customer yet.</p> : <div className="mt-5 grid items-center gap-5 sm:grid-cols-[150px_minmax(0,1fr)]">
          <div className="mx-auto grid size-36 place-items-center rounded-full" role="img" aria-label={`Payment distribution: ${bankPercent}% bank transfer or UPI, ${cashPercent}% cash, ${otherPercent}% other`} style={{ background: `conic-gradient(#124BFF 0 ${bankPercent}%, #16A34A ${bankPercent}% ${bankPercent + cashPercent}%, #7868E6 ${bankPercent + cashPercent}% 100%)` }}><div className="grid size-24 place-content-center rounded-full bg-white text-center"><strong className="text-lg tabular-nums">{formatPaise(grossCollectionsPaise)}</strong><span className="text-[10px] text-slate-500">Collected</span></div></div>
          <div className="space-y-3">{[["Bank Transfer / UPI", bankCollectionsPaise, bankPercent, "#124BFF"], ["Cash", cashCollectionsPaise, cashPercent, "#16A34A"], ["Other methods", otherCollectionsPaise, otherPercent, "#7868E6"]].filter(([, amount]) => Number(amount) > 0).map(([label, amount, percent, color]) => <div key={String(label)}><div className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 font-semibold text-slate-700"><span className="size-2.5 rounded-full" style={{ backgroundColor: String(color) }} />{String(label)}</span><span className="text-right"><strong className="tabular-nums">{formatPaise(Number(amount))}</strong><span className="ml-2 text-slate-500">{String(percent)}%</span></span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${Number(percent)}%`, backgroundColor: String(color) }} /></div></div>)}</div>
        </div>}
      </section>
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto text-[11px] font-semibold pb-px">
        {[
          { key: "OVERVIEW", label: "Overview" },
          { key: "PROJECTS", label: "Projects (" + projects.length + ")" },
          { key: "INVOICES", label: "Invoices (" + invoices.length + ")" },
          { key: "PAYMENTS", label: "Payments (" + payments.length + ")" },
          { key: "ADVANCES", label: "Advances & EMI (" + (advances.length + emiPlans.length) + ")" },
          { key: "REFUNDS", label: "Refunds (" + refunds.length + ")" },
          { key: "EXPENSES", label: "Expenses (" + expenses.length + ")" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`px-3 py-2 border-b-2 whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? "border-[#124BFF] text-[#124BFF] font-bold"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <div className="space-y-4">
        {/* Tab 1: Overview */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-4">
              <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-bold text-sm text-[#0B1F40]">
                  Customer Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Email Address</span>
                    <span className="font-semibold text-slate-800">{customer.email || "Not provided"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Phone Number</span>
                    <span className="font-semibold text-slate-800">{customer.phone}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block text-[11px]">Billing Address</span>
                    <span className="font-semibold text-slate-800">{customer.billingAddress}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Account Created</span>
                    <span className="font-semibold text-slate-800">{new Date(customer.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Last Updated</span>
                    <span className="font-semibold text-slate-800">{new Date(customer.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Acquisition Source</span>
                    <span className="font-semibold text-slate-800">{displayLabel(customer.acquisitionSource)}</span>
                  </div>
                </div>
              </div>

              {customer.notes && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <h4 className="font-bold text-slate-700 mb-1">Administrative Notes</h4>
                  <p className="text-slate-600 leading-relaxed">{customer.notes}</p>
                </div>
              )}
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <h4 className="mb-2 text-xs font-bold text-[#0B1F40]">Ownership and responsibility history</h4>
                {ownershipHistory.length === 0 ? <p className="text-xs text-slate-500">No ownership changes recorded.</p> : <div className="space-y-2">{ownershipHistory.map((entry, index) => <div key={String(entry.id || index)} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"><span className="font-semibold">{displayLabel(String(entry.responsibility_type || "Ownership update"))}</span><span className="ml-2 text-slate-500">{String(entry.created_at || entry.effective_from || "Date not recorded")}</span></div>)}</div>}
              </div>
          </div>
        )}

        {/* Tab 2: Projects (Real Data) */}
        {activeTab === "PROJECTS" && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {projects.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No projects currently linked to this customer account.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                    <th className="py-2.5 px-3">Project Code</th>
                    <th className="py-2.5 px-3">Project Name</th>
                    <th className="py-2.5 px-3">Division</th>
                    <th className="py-2.5 px-3 text-right">Agreed Value</th>
                    <th className="py-2.5 px-3">Target Completion</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{p.code}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{p.name}</td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {p.businessDivision === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatPaise(p.agreedValuePaise)}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{p.expectedCompletionDate}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          p.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-blue-50 text-[#124BFF]"
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 3: Invoices (Real Data) */}
        {activeTab === "INVOICES" && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {invoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No invoices raised for this customer yet.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                    <th className="py-2.5 px-3">Invoice No.</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Issue Date</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3 text-right">Total Amount</th>
                    <th className="py-2.5 px-3 text-right">Balance Due</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{inv.invoiceNumber}</td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {displayLabel(inv.invoiceType)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500">{inv.issueDate}</td>
                      <td className="py-3 px-3 text-slate-500">{inv.dueDate}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatPaise(inv.totalPaise)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                        {inv.balancePaise > 0 ? (
                          <span className="text-rose-600">{formatPaise(inv.balancePaise)}</span>
                        ) : (
                          <span className="text-emerald-600">₹0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            inv.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : inv.status === "PART_PAID"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 4: Payments (Real Data) */}
        {activeTab === "PAYMENTS" && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {payments.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No payment receipts recorded for this customer yet.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                    <th className="py-2.5 px-3">Receipt No.</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3">Allocation</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3 text-right">Amount Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{pay.paymentNumber}</td>
                      <td className="py-3 px-3 text-slate-500">{pay.paymentDate}</td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {paymentMethodLabel(pay.paymentMode)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{displayLabel(pay.allocationType)}</td>
                      <td className="py-3 px-3 font-mono text-slate-500">{pay.referenceNote || "Direct Collection"}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600 tabular-nums">
                        {formatPaise(pay.amountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 5: Advances and EMI (Real Data) */}
        {activeTab === "ADVANCES" && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {advances.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No advance milestone orders recorded for this customer.
                </div>
              ) : (
                <div className="p-4 space-y-3">
                  {advances.map((adv) => (
                    <div key={adv.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-xs font-bold text-[#124BFF]">{adv.advanceNumber}</span>
                        <span className="text-xs font-bold text-slate-700">
                          Total Order: {formatPaise(adv.totalOrderValuePaise)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Received: <strong className="text-emerald-600">{formatPaise(adv.receivedPaise)}</strong></span>
                        <span>Balance: <strong className="text-amber-600">{formatPaise(adv.balancePaise)}</strong></span>
                        <span>Status: <strong className="text-blue-600">{adv.status}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#0B1F40]">EMI Plans ({emiPlans.length})</h3>
              {emiPlans.length === 0 ? (
                <p className="text-slate-400">No EMI plans configured for this customer.</p>
              ) : (
                emiPlans.map((emi) => (
                  <div key={emi.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-[#124BFF] mr-2">{emi.emiNumber}</span>
                      <span className="text-slate-600">{emi.durationMonths} months · Principal {formatPaise(emi.totalPrincipalPaise)}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold">{emi.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab: Refunds & Credit Notes */}
        {activeTab === "REFUNDS" && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
            {refunds.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No refunds or credit notes recorded.</p>
            ) : (
              refunds.map((r) => (
                <div key={r.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-rose-600">{r.refundNumber} · {r.refundMode === "CASH" ? "Cash" : r.refundMode === "CREDIT_NOTE" ? "Credit note" : "Bank Transfer / UPI"}</p>
                    <p className="text-[11px] text-slate-600">{r.reason} ({r.processedAt.slice(0, 10)})</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-rose-700">{formatPaise(r.refundAmountPaise)}</span>
                    {r.status === "PROCESSED" ? <a href={`/api/admin/refunds/${r.id}/pdf`} className="text-[#124BFF] font-semibold inline-flex items-center gap-1 hover:underline">
                      <Download size={12} /> Voucher PDF
                    </a> : <span className="text-slate-500">Cancelled</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Existing legacy fund history remains readable for reconciliation. */}
        {activeTab === "EXPENSES" && (
          <div className="space-y-4">
            <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#0B1F40]">Direct Customer &amp; Project Expenses ({expenses.length})</h3>
              {expenses.length === 0 ? (
                <p className="text-slate-400">No direct company expenses attributed to this customer.</p>
              ) : (
                expenses.map((e) => (
                  <div key={e.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between">
                    <span><strong>{e.expenseNumber}</strong> · {e.vendorName} ({displayLabel(e.category)}) — {displayLabel(e.paymentStatus)}</span>
                    <span className="font-mono font-bold">{formatPaise(e.amountPaise)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}


      </div>
      </>}

    </div>
  );
}

