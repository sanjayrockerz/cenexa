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
  CommercialAgreementEntity,
  CalendarEventEntity,
  formatPaise,
} from "@/types/admin";
import { getCustomerById } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { getInvoices } from "@/lib/data/invoices";
import { getPayments } from "@/lib/data/payments";
import { getAdvanceOrders } from "@/lib/data/advances";
import { getAgreements, getCustomerResponsibilityHistory } from "@/lib/data/agreements";
import { getEmiPlans } from "@/lib/data/credit-emi";
import { getRefunds } from "@/lib/data/refunds";
import { getExpenses, type ExtendedExpenseEntity } from "@/lib/data/expenses";
import { getClientSpends, type ExtendedClientSpendEntity } from "@/lib/data/client-spend";
import { getCalendarEvents } from "@/lib/data/calendar";
import { getReferralPartners, type ExtendedReferralPartnerEntity } from "@/lib/data/referrals";
import { getAuditLogs } from "@/lib/data/audit";
import {
  ArrowLeft,
  AlertCircle,
  Download,
} from "lucide-react";

type TabKey =
  | "OVERVIEW"
  | "PROJECTS"
  | "AGREEMENTS"
  | "INVOICES"
  | "PAYMENTS"
  | "ADVANCES"
  | "REFUNDS"
  | "EXPENSES"
  | "MEETINGS"
  | "ACTIVITY";

export default function CustomerDetailPage() {
  const params = useParams();
  const customerId = params?.id as string;

  const [customer, setCustomer] = useState<CustomerEntity | null>(null);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [agreements, setAgreements] = useState<CommercialAgreementEntity[]>([]);
  const [emiPlans, setEmiPlans] = useState<Awaited<ReturnType<typeof getEmiPlans>>>([]);
  const [refunds, setRefunds] = useState<Awaited<ReturnType<typeof getRefunds>>>([]);
  const [expenses, setExpenses] = useState<ExtendedExpenseEntity[]>([]);
  const [clientSpends, setClientSpends] = useState<ExtendedClientSpendEntity[]>([]);
  const [meetings, setMeetings] = useState<CalendarEventEntity[]>([]);
  const [referrals, setReferrals] = useState<ExtendedReferralPartnerEntity[]>([]);
  const [ownershipHistory, setOwnershipHistory] = useState<Record<string, unknown>[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("OVERVIEW");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      if (!customerId) return;
      setLoading(true);
      setLoadError(null);
      try {
        const c = await getCustomerById(customerId);
        setCustomer(c);
        setLoading(false);
        if (!c) return;

        // The profile is the first useful view; fetch histories after it is visible.
        const projectsPromise = getProjects({ customerId: c.id });
        const [prjs, invs, pays, advs, ags, emis, refs, exps, spends, evts, refPartners, ownHist, logs] = await Promise.all([
          projectsPromise,
          getInvoices({ customerId: c.id }),
          getPayments(undefined, c.id),
          getAdvanceOrders(undefined, c.id),
          getAgreements({ customerId: c.id }).catch(() => []),
          getEmiPlans("COMBINED", c.id).catch(() => []),
          getRefunds("COMBINED", c.id).catch(() => []),
          projectsPromise.then((customerProjects) => getExpenses("COMBINED", c.id, customerProjects.map((project) => project.id))).catch(() => []),
          getClientSpends(c.id).catch(() => []),
          getCalendarEvents(c.id).catch(() => []),
          getReferralPartners(c.id).catch(() => []),
          getCustomerResponsibilityHistory(c.id).catch(() => []),
          getAuditLogs(100, c.id),
        ]);
        const projectIds = new Set(prjs.map((p) => p.id));
        setProjects(prjs);
        setInvoices(invs);
        setPayments(pays.filter((p) => p.customerId === c.id));
        setAdvances(advs.filter((a) => a.customerId === c.id));
        setAgreements(ags.filter((a) => a.customerId === c.id));
        setEmiPlans(emis.filter((e) => e.customerId === c.id));
        setRefunds(refs.filter((r) => r.customerId === c.id));
        setExpenses(exps.filter((e) => e.customerId === c.id || (e.projectId && projectIds.has(e.projectId))));
        setClientSpends(spends.filter((s) => s.customerId === c.id));
        setMeetings(evts.filter((e) => e.customerId === c.id));
        setReferrals(refPartners.filter((rp) => rp.referredCustomerId === c.id));
        setOwnershipHistory(ownHist as Record<string, unknown>[]);
        setAuditLogs(logs as Array<Record<string, unknown>>);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "Customer details could not be loaded.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [customerId]);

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

  const customerAuditHistory = auditLogs.filter(
    (log) =>
      String(log.entity_id || "") === customer.id ||
      (log.metadata && (log.metadata as Record<string, string>).code === customer.code)
  );

  return (
    <div className="space-y-6">
      {/* Back button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
        >
          <ArrowLeft size={14} /> Back to Customers
        </Link>
        <span className="font-mono text-xs text-[#124BFF] font-bold bg-blue-50 px-2 py-0.5 rounded">
          {customer.code}
        </span>
      </div>

      {/* Profile Header Card */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF2FF] text-[#124BFF] font-extrabold text-2xl flex items-center justify-center flex-shrink-0">
            {customer.companyName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B1F40]">
                {customer.companyName}
              </h1>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                customer.status === "ACTIVE"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}>
                {customer.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-3">
              <span>Contact: <strong>{customer.contactPerson}</strong></span>
              <span>•</span>
              <span className="font-mono">GSTIN: {customer.gstin || "Unregistered"}</span>
            </p>
          </div>
        </div>

        {/* Division Badges */}
        <div className="flex items-center gap-2">
          {customer.businessDivisions.map((d) => (
            <span
              key={d}
              className={`text-xs font-bold px-3 py-1 rounded-lg ${
                d === "WEB_DEV"
                  ? "bg-blue-50 text-blue-700 border border-blue-100"
                  : "bg-purple-50 text-purple-700 border border-purple-100"
              }`}
            >
              {d === "WEB_DEV" ? "Web Development" : "Digital Marketing"}
            </span>
          ))}
        </div>
      </div>

      {/* Customer 360 Quick Actions (Section 4) */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link href={`/admin/projects?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">
          + Create Project
        </Link>
        <Link href={`/admin/commercial/agreements?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          + Create Agreement
        </Link>
        <Link href={`/admin/finance/invoices/new?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg bg-[#124BFF] text-white font-semibold hover:bg-blue-700">
          + Create Invoice
        </Link>
        <Link href={`/admin/finance/payments?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          Record Payment
        </Link>
        <Link href={`/admin/finance/advances?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          + Create Advance Order
        </Link>
        <Link href={`/admin/finance/invoices/new?invoiceType=CREDIT&customerId=${customer.id}&returnTo=credit-emi`} className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 font-semibold text-[#124BFF] hover:bg-blue-100">
          + Create Credit Invoice
        </Link>
        <Link href={`/admin/finance/credit-emi?tab=EMI&customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          + Create EMI Plan
        </Link>
        <Link href={`/admin/calendar?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          Schedule Meeting
        </Link>
        <Link href={`/admin/system/notifications?customerId=${customer.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          Add Follow-up
        </Link>
        <Link href={`/admin/management/client-spend?customerId=${customer.id}&action=funds`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          Record Client Funds
        </Link>
        <Link href={`/admin/management/client-spend?customerId=${customer.id}&action=spend`} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50">
          Record Client Expenditure
        </Link>
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto text-xs font-semibold pb-px">
        {[
          { key: "OVERVIEW", label: "Overview" },
          { key: "PROJECTS", label: `Projects (${projects.length})` },
          { key: "AGREEMENTS", label: `Agreements (${agreements.length})` },
          { key: "INVOICES", label: `Invoices (${invoices.length})` },
          { key: "PAYMENTS", label: `Payments (${payments.length})` },
          { key: "ADVANCES", label: `Advances & EMI (${advances.length + emiPlans.length})` },
          { key: "REFUNDS", label: `Refunds (${refunds.length})` },
          { key: "EXPENSES", label: `Expenses & Ad Funds (${expenses.length + clientSpends.length})` },
          { key: "MEETINGS", label: `Meetings (${meetings.length})` },
          { key: "ACTIVITY", label: `Activity (${customerAuditHistory.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`px-4 py-2.5 border-b-2 whitespace-nowrap transition-all ${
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
                  Contact &amp; Account Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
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
                    <span className="font-semibold text-slate-800">{customer.acquisitionSource || "Not recorded"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Referral Relationship</span>
                    <span className="font-semibold text-slate-800">{referrals[0]?.partnerName || "None"}</span>
                  </div>
                </div>
              </div>

              {customer.notes && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <h4 className="font-bold text-slate-700 mb-1">Administrative Notes</h4>
                  <p className="text-slate-600 leading-relaxed">{customer.notes}</p>
                </div>
              )}
            </div>

            <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3 h-fit">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
                Authoritative Financial Summary
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Active Projects / Agreements:</span>
                  <span className="font-bold text-slate-800">{projects.length} / {agreements.filter((a) => a.status === "ACTIVE").length}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Gross Collections:</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatPaise(payments.reduce((s, p) => s + p.amountPaise, 0))}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Refunds Issued:</span>
                  <span className="font-bold text-rose-600 tabular-nums">
                    {formatPaise(refunds.reduce((s, r) => s + r.refundAmountPaise, 0))}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Outstanding Receivables:</span>
                  <span className="font-bold text-amber-700 tabular-nums">
                    {formatPaise(invoices.filter((i) => i.status !== "CANCELLED" && i.status !== "DRAFT").reduce((s, i) => s + i.balancePaise, 0))}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Direct Expenses &amp; Referrals:</span>
                  <span className="font-bold text-slate-700 tabular-nums">
                    {formatPaise(
                      expenses.filter((e) => e.paymentStatus !== "REVERSED").reduce((s, e) => s + e.amountPaise, 0) +
                        referrals.reduce((s, r) => s + r.earnedPaise, 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Ownership Changes:</span>
                  <span className="font-bold text-slate-700">{ownershipHistory.length}</span>
                </div>
              </div>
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
                          {inv.invoiceType.replace("_", " ")}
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
                          {pay.paymentMode.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{pay.allocationType.replace("_", " ")}</td>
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

        {/* Tab: Commercial Agreements & Subscriptions */}
        {activeTab === "AGREEMENTS" && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            {agreements.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No commercial agreements linked to this customer.</p>
            ) : (
              agreements.map((ag) => (
                <div key={ag.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-[#124BFF] mr-2">{ag.agreementCode}</span>
                      <span className="font-bold text-slate-900">{ag.name}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold">{ag.status} · {ag.arrangementType}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                    <span>Type: {ag.arrangementType}</span>
                    <span>Division: {ag.businessDivision}</span>
                    <span>Start: {ag.startDate}</span>
                    {ag.endDate && <span>End: {ag.endDate}</span>}
                  </div>
                  <div className="space-y-1 pt-1">
                    {ag.components.map((c) => (
                      <div key={c.id} className="flex justify-between text-[11px] text-slate-700">
                        <span>{c.description} ({c.frequency} · {c.billingTrigger})</span>
                        <span className="font-mono font-semibold">{formatPaise(c.amountPaise * c.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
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
                    <p className="font-mono font-bold text-rose-600">{r.refundNumber} · {r.refundMode}</p>
                    <p className="text-[11px] text-slate-600">{r.reason} ({r.processedAt.slice(0, 10)})</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-rose-700">{formatPaise(r.refundAmountPaise)}</span>
                    <a href={`/api/admin/refunds/${r.id}/pdf`} className="text-[#124BFF] font-semibold inline-flex items-center gap-1 hover:underline">
                      <Download size={12} /> Voucher PDF
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 6: Expenses & Client Advertising Funds */}
        {activeTab === "EXPENSES" && (
          <div className="space-y-4">
            <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#0B1F40]">Direct Customer &amp; Project Expenses ({expenses.length})</h3>
              {expenses.length === 0 ? (
                <p className="text-slate-400">No direct company expenses attributed to this customer.</p>
              ) : (
                expenses.map((e) => (
                  <div key={e.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between">
                    <span><strong className="font-mono">{e.expenseNumber}</strong> · {e.vendorName} ({e.category}) — {e.paymentStatus}</span>
                    <span className="font-mono font-bold">{formatPaise(e.amountPaise)}</span>
                  </div>
                ))
              )}
            </div>
            <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#0B1F40]">Client Advertising Funds (Pass-Through &amp; Recoverable) ({clientSpends.length})</h3>
              {clientSpends.length === 0 ? (
                <p className="text-slate-400">No client advertising fund entries recorded.</p>
              ) : (
                clientSpends.map((s) => (
                  <div key={s.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span><strong className="font-mono">{s.spendCode}</strong> · {s.platformVendor} ({s.fundingType} · {s.status})</span>
                      {s.receiptRef && (
                        <span className="text-[10px] font-mono text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                          Ref: {s.receiptRef}
                        </span>
                      )}
                      {s.receiptPath && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(`/api/admin/client-spend/receipt?path=${encodeURIComponent(s.receiptPath!)}`);
                            const json = (await res.json()) as { signedUrl?: string };
                            if (res.ok && json.signedUrl) window.open(json.signedUrl, "_blank", "noopener,noreferrer");
                          }}
                          className="text-[10px] font-semibold text-[#124BFF] hover:underline"
                        >
                          View Receipt
                        </button>
                      )}
                    </div>
                    <span className="font-mono font-bold">
                      {s.fundingType === "PASS_THROUGH_FUND"
                        ? `Dep ${formatPaise(s.budgetDepositedPaise || 0)} / Spend ${formatPaise(s.amountPaise || 0)}`
                        : `Spend ${formatPaise(s.amountPaise || 0)} / Recov ${formatPaise(s.recoveredPaise || 0)}`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 7: Meetings & Shoots */}
        {activeTab === "MEETINGS" && (
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
            <h3 className="font-bold uppercase tracking-wider text-[#0B1F40]">Scheduled Meetings &amp; Marketing Shoots ({meetings.length})</h3>
            {meetings.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No meetings or shoots scheduled for this customer.</p>
            ) : (
              meetings.map((m) => (
                <div key={m.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800">{m.title} ({m.eventType})</p>
                    <p className="text-[11px] text-slate-500">{m.eventDate} {m.eventTime || ""} · {m.assignedWorkerName || "Unassigned"}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold">{m.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 8: Activity Audit History */}
        {activeTab === "ACTIVITY" && (
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Audit Log Timeline for {customer.companyName}
            </h3>
            {customerAuditHistory.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No audit events recorded for this customer yet.</p>
            ) : (
              <div className="space-y-3">
                {customerAuditHistory.map((log) => (
                  <div key={String(log.id)} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex items-start justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{String(log.action)}</p>
                      <p className="text-[11px] text-slate-400">Actor: {String(log.actor_email || "")}</p>
                    </div>
                    <span className="text-[10px] text-slate-400">{new Date(String(log.created_at)).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

