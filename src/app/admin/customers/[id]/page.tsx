"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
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
import { archiveCustomer, getCustomerById, updateCustomer } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { getInvoicesForExport } from "@/lib/data/invoices";
import { getPaymentsForExport } from "@/lib/data/payments";
import { getAdvanceOrders } from "@/lib/data/advances";
import { getAgreements, getCustomerResponsibilityHistory } from "@/lib/data/agreements";
import { getEmiPlans } from "@/lib/data/credit-emi";
import { getRefundsForExport } from "@/lib/data/refunds";
import { getExpensesForExport, type ExtendedExpenseEntity } from "@/lib/data/expenses";
import { getCalendarEvents } from "@/lib/data/calendar";
import { getReferralPartners, type ExtendedReferralPartnerEntity } from "@/lib/data/referrals";
import { getWorkerPayrollLedger } from "@/lib/data/payroll";
import { getAuditLogs } from "@/lib/data/audit";
import { customerCodeLabel, displayLabel, divisionLabel, paymentMethodLabel } from "@/lib/admin-controls/display-labels";
import {
  ArrowLeft,
  AlertCircle,
  Download,
  ChevronDown,
  Pencil,
  X,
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
  const [refunds, setRefunds] = useState<Awaited<ReturnType<typeof getRefundsForExport>>>([]);
  const [expenses, setExpenses] = useState<ExtendedExpenseEntity[]>([]);
  const [meetings, setMeetings] = useState<CalendarEventEntity[]>([]);
  const [referrals, setReferrals] = useState<ExtendedReferralPartnerEntity[]>([]);
  const [projectPayroll, setProjectPayroll] = useState<Awaited<ReturnType<typeof getWorkerPayrollLedger>>>([]);
  const [ownershipHistory, setOwnershipHistory] = useState<Record<string, unknown>[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("OVERVIEW");
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [loadedTabs, setLoadedTabs] = useState<Record<string, boolean>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [editCustomerSaving, setEditCustomerSaving] = useState(false);
  const [editCustomerError, setEditCustomerError] = useState<string | null>(null);
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editGstin, setEditGstin] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!customerId) return;
      setLoading(true);
      setCustomer(null);
      setHistoryLoading(true);
      setLoadError(null);
      setUnavailable([]);
      try {
        const c = await getCustomerById(customerId);
        if (!active) return;
        setCustomer(c);
        setLoading(false);
        if (!c) return;

        // The profile is the first useful view; fetch histories after it is visible.
        const projectsPromise = getProjects({ customerId: c.id });
        const [prjs, invs, pays, refs, exps, refPartners] = await Promise.all([
          projectsPromise,
          getInvoicesForExport({ customerId: c.id }),
          getPaymentsForExport({ customerId: c.id }),
          getRefundsForExport({ customerId: c.id }),
          getExpensesForExport({ customerId: c.id }),
          getReferralPartners(c.id),
        ]);
        const payrollRows = await getWorkerPayrollLedger({ projectIds: prjs.map((project) => project.id) });
        if (!active) return;
        const projectIds = new Set(prjs.map((p) => p.id));
        setProjects(prjs);
        setInvoices(invs);
        setPayments(pays.filter((p) => p.customerId === c.id));
        setRefunds(refs.filter((r) => r.customerId === c.id));
        setExpenses(exps.filter((e) => e.customerId === c.id || (e.projectId && projectIds.has(e.projectId))));
        setReferrals(refPartners.filter((rp) => rp.referredCustomerId === c.id));
        setProjectPayroll(payrollRows);
        setLoadedTabs({ OVERVIEW: true, PROJECTS: true, INVOICES: true, PAYMENTS: true, EXPENSES: true, REFUNDS: true });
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
    if (!customer || loadedTabs[activeTab] || !["ADVANCES", "AGREEMENTS", "MEETINGS", "ACTIVITY"].includes(activeTab)) return;
    let active = true;
    setTabLoading(true);
    const load = async () => {
      try {
        if (activeTab === "ADVANCES") {
          const [advs, emis] = await Promise.all([getAdvanceOrders(undefined, customer.id), getEmiPlans("COMBINED", customer.id)]);
          if (active) { setAdvances(advs.filter((item) => item.customerId === customer.id)); setEmiPlans(emis.filter((item) => item.customerId === customer.id)); }
        } else if (activeTab === "AGREEMENTS") {
          const result = await getAgreements({ customerId: customer.id });
          if (active) setAgreements(result.filter((item) => item.customerId === customer.id));
        } else if (activeTab === "MEETINGS") {
          const result = await getCalendarEvents(customer.id);
          if (active) setMeetings(result.filter((item) => item.customerId === customer.id));
        } else if (activeTab === "ACTIVITY") {
          const [ownership, logs] = await Promise.all([getCustomerResponsibilityHistory(customer.id), getAuditLogs(100, customer.id)]);
          if (active) { setOwnershipHistory(ownership as Record<string, unknown>[]); setAuditLogs(logs as Array<Record<string, unknown>>); }
        }
        if (active) setLoadedTabs((current) => ({ ...current, [activeTab]: true }));
      } catch {
        if (active) setUnavailable((current) => current.includes(activeTab.toLowerCase()) ? current : [...current, activeTab.toLowerCase()]);
      } finally {
        if (active) setTabLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [customer, activeTab, loadedTabs]);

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
  const grossCollectionsPaise = payments.reduce((sum, payment) => sum + payment.amountPaise, 0);
  const bankCollectionsPaise = payments
    .filter((payment) => ["BANK_TRANSFER", "UPI", "UPI_QR"].includes(payment.paymentMode))
    .reduce((sum, payment) => sum + payment.amountPaise, 0);
  const cashCollectionsPaise = payments
    .filter((payment) => payment.paymentMode === "CASH")
    .reduce((sum, payment) => sum + payment.amountPaise, 0);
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
  const activeTabUnavailable = (activeTab === "AGREEMENTS" && unavailable.includes("agreements")) ||
    (activeTab === "ADVANCES" && (unavailable.includes("advances") || unavailable.includes("emi"))) ||
    (activeTab === "MEETINGS" && unavailable.includes("meetings")) ||
    (activeTab === "ACTIVITY" && unavailable.includes("activity"));

  const openCustomerEdit = () => {
    setEditCompanyName(customer.companyName);
    setEditContact(customer.contactPerson);
    setEditPhone(customer.phone);
    setEditEmail(customer.email || "");
    setEditAddress(customer.billingAddress || "");
    setEditGstin(customer.gstin || "");
    setEditNotes(customer.notes || "");
    setEditCustomerError(null);
    setEditCustomerOpen(true);
  };

  const saveCustomerEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editCustomerSaving) return;
    setEditCustomerSaving(true);
    setEditCustomerError(null);
    try {
      const result = await updateCustomer(customer.id, {
        companyName: editCompanyName,
        contactPerson: editContact,
        phone: editPhone,
        email: editEmail,
        billingAddress: editAddress,
        gstin: editGstin,
        notes: editNotes,
      });
      if (!result.success || !result.customer) {
        setEditCustomerError(result.error || "Customer details could not be saved.");
        return;
      }
      setCustomer(result.customer);
      setEditCustomerOpen(false);
    } catch (error) {
      setEditCustomerError(error instanceof Error ? error.message : "Customer details could not be saved.");
    } finally {
      setEditCustomerSaving(false);
    }
  };

  const handleArchiveCustomer = async (reason?: string) => {
    if (archiveSaving) return;
    setArchiveSaving(true);
    setArchiveError("");
    try {
      const result = await archiveCustomer(customer.id, reason || "");
      if (!result.success) {
        setArchiveError(result.error || "Customer could not be archived.");
        return;
      }
      setCustomer((current) => current ? { ...current, status: "ARCHIVED" } : current);
      setArchiveOpen(false);
      setShowMoreActions(false);
    } catch (error) {
      setArchiveError(error instanceof Error ? error.message : "Customer could not be archived.");
    } finally {
      setArchiveSaving(false);
    }
  };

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
        </div>
      </div>

      {/* Customer 360 Quick Actions (Section 4) */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <button type="button" onClick={openCustomerEdit} className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#dbe2f0] bg-white px-3 py-2 font-bold text-[#273453] hover:bg-[#f5f8ff]"><Pencil size={13} /> Edit Customer</button>
        <Link href={`/admin/finance/invoices/new?customerId=${customer.id}`} className="rounded-[9px] bg-[#155dfc] px-3 py-2 font-bold text-white shadow-sm hover:bg-blue-700">
          + Create Invoice
        </Link>
        <Link href={`/admin/finance/payments?customerId=${customer.id}`} className="rounded-[9px] border border-[#dbe2f0] bg-white px-3 py-2 font-bold text-[#273453] hover:bg-[#f5f8ff]">
          Record Payment
        </Link>
        <Link href={`/admin/projects?customerId=${customer.id}`} className="rounded-[9px] border border-[#dbe2f0] bg-white px-3 py-2 font-bold text-[#273453] hover:bg-[#f5f8ff]">
          + Create Project
        </Link>
        <div className="relative"><button type="button" onClick={() => setShowMoreActions((open) => !open)} className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#dbe2f0] bg-white px-3 py-2 font-bold text-[#273453] hover:bg-[#f5f8ff]">More Actions <ChevronDown size={13} /></button>{showMoreActions && <div className="absolute left-0 top-full z-20 mt-2 w-56 rounded-[10px] border border-[#dbe2f0] bg-white p-1.5 shadow-xl"><Link onClick={() => setShowMoreActions(false)} href={`/admin/finance/refunds?customerId=${customer.id}`} className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#f5f8ff]">View refunds</Link><Link onClick={() => setShowMoreActions(false)} href={`/admin/finance/credit-emi?customerId=${customer.id}`} className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#f5f8ff]">View EMI schedules</Link>{customer.status === "ACTIVE" && <button type="button" onClick={() => { setArchiveError(""); setArchiveOpen(true); setShowMoreActions(false); }} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50">Archive customer</button>}</div>}</div>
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
        <h2 className="text-sm font-bold text-[#0B1F40]">Payment Breakdown</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-sm font-medium text-slate-700">Bank Transfer / UPI</span><strong className="text-base tabular-nums text-[#102447]">{formatPaise(bankCollectionsPaise)}</strong></div>
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-sm font-medium text-slate-700">Cash</span><strong className="text-base tabular-nums text-[#102447]">{formatPaise(cashCollectionsPaise)}</strong></div>
        </div>
        <div aria-label="Payment method collection proportions" className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-200"><span className="bg-[#2864ed]" style={{ width: `${grossCollectionsPaise ? bankCollectionsPaise / grossCollectionsPaise * 100 : 0}%` }} /><span className="bg-[#19a35b]" style={{ width: `${grossCollectionsPaise ? cashCollectionsPaise / grossCollectionsPaise * 100 : 0}%` }} /></div>
      </section>
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto text-[11px] font-semibold pb-px">
        {[
          { key: "OVERVIEW", label: "Overview" },
          { key: "PROJECTS", label: `Projects (${projects.length})` },
          { key: "AGREEMENTS", label: unavailable.includes("agreements") ? "Service Terms History (unavailable)" : `Service Terms History (${agreements.length})` },
          { key: "INVOICES", label: `Invoices (${invoices.length})` },
          { key: "PAYMENTS", label: `Payments (${payments.length})` },
          { key: "ADVANCES", label: unavailable.includes("advances") || unavailable.includes("emi") ? "Advances & EMI (unavailable)" : `Advances & EMI (${advances.length + emiPlans.length})` },
          { key: "REFUNDS", label: `Refunds (${refunds.length})` },
          { key: "EXPENSES", label: `Expenses (${expenses.length})` },
          { key: "MEETINGS", label: unavailable.includes("meetings") ? "Meetings (unavailable)" : `Meetings (${meetings.length})` },
          { key: "ACTIVITY", label: unavailable.includes("activity") ? "Activity (unavailable)" : `Activity (${customerAuditHistory.length})` },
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
      {tabLoading && <p role="status" className="rounded-lg bg-white px-4 py-3 text-xs font-medium text-slate-600">Loading this customer’s records…</p>}
      {activeTabUnavailable && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">This section could not be loaded. <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>Retry</button></div>}
      <div className="space-y-4" hidden={activeTabUnavailable}>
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

        {/* Historical terms stay visible for records and billing traceability; no new terms are created here. */}
        {activeTab === "AGREEMENTS" && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div>
              <h3 className="font-bold text-sm text-[#0B1F40]">Historical service terms and billing schedules</h3>
              <p className="mt-1 text-xs text-slate-500">Existing records remain available for financial history. New billing is configured from services, projects and invoices.</p>
            </div>
            {agreements.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No historical service terms are linked to this customer.</p>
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
                  <a href={`/api/admin/agreements/${ag.id}/pdf`} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#124BFF] hover:underline">
                    <Download size={12} /> Download saved document
                  </a>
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
      </>}
      {editCustomerOpen && <AdminDialog open onClose={() => { if (!editCustomerSaving) setEditCustomerOpen(false); }} size="large" label="Edit customer">
        <form onSubmit={saveCustomerEdit} className="admin-dialog__form">
          <header className="admin-dialog__header"><div><h2 className="text-lg font-bold text-[#0B1F40]">Edit Customer</h2><p className="mt-1 text-xs text-slate-500">{customerCodeLabel(customer.code)} · {customer.companyName}</p></div><button type="button" aria-label="Close edit customer" disabled={editCustomerSaving} onClick={() => setEditCustomerOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
          <div className="admin-dialog__body space-y-5">
            <section className="admin-form-section"><h3 className="admin-form-section__title">Customer and contact information</h3><div className="admin-form-grid">
              <div className="admin-form-field"><label htmlFor="edit-customer-company">Company name *</label><input id="edit-customer-company" required minLength={2} maxLength={160} value={editCompanyName} onChange={(event) => setEditCompanyName(event.target.value)} /></div>
              <div className="admin-form-field"><label htmlFor="edit-customer-contact">Contact person *</label><input id="edit-customer-contact" required value={editContact} onChange={(event) => setEditContact(event.target.value)} /></div>
              <div className="admin-form-field"><label htmlFor="edit-customer-phone">Phone number *</label><input id="edit-customer-phone" required type="tel" value={editPhone} onChange={(event) => setEditPhone(event.target.value)} /></div>
              <div className="admin-form-field"><label htmlFor="edit-customer-email">Email <span className="font-normal text-slate-500">(optional)</span></label><input id="edit-customer-email" type="email" value={editEmail} onChange={(event) => setEditEmail(event.target.value)} /></div>
              <div className="admin-form-field admin-form-span"><label htmlFor="edit-customer-address">Billing address</label><textarea id="edit-customer-address" rows={3} value={editAddress} onChange={(event) => setEditAddress(event.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-sm" /></div>
              <div className="admin-form-field"><label htmlFor="edit-customer-gstin">GSTIN <span className="font-normal text-slate-500">(optional)</span></label><input id="edit-customer-gstin" value={editGstin} onChange={(event) => setEditGstin(event.target.value)} /></div>
              <div className="admin-form-field admin-form-span"><label htmlFor="edit-customer-notes">Notes <span className="font-normal text-slate-500">(optional)</span></label><textarea id="edit-customer-notes" rows={3} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-sm" /></div>
            </div></section>
            {editCustomerError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-800">{editCustomerError}</p>}
          </div>
          <footer className="admin-dialog__footer"><button type="button" disabled={editCustomerSaving} onClick={() => setEditCustomerOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button><button type="submit" disabled={editCustomerSaving || !editCompanyName.trim() || !editContact.trim() || !editPhone.trim()} className="rounded-lg bg-[#155dfc] px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{editCustomerSaving ? "Saving…" : "Save Changes"}</button></footer>
        </form>
      </AdminDialog>}
      <ConfirmActionDialog open={archiveOpen} action="Archive" recordName={customer.companyName} reference={customerCodeLabel(customer.code)} consequence="This hides the customer from active selection while preserving their invoices, payments, projects, and audit history." busy={archiveSaving} error={archiveError} onCancel={() => { if (!archiveSaving) setArchiveOpen(false); }} onConfirm={handleArchiveCustomer} />
    </div>
  );
}

