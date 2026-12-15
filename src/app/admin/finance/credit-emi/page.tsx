"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";
import { ReportExportControls } from "@/components/admin/report-export-controls";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { getBusinessDateString, normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { clearPersistentRequestKey, getPersistentRequestKey } from "@/lib/admin-controls/request-key";
import { summarizeEmiSettlement } from "@/lib/admin-controls/emi-settlement-summary";

import { useState, useEffect, useMemo, useCallback } from "react";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/admin-controls/payment-methods";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import Link from "next/link";
import {
  PiggyBank,
  Plus,
  FileText,
  Download,
  CheckCircle2,
  Pencil,
  Search,
  IndianRupee,
  CalendarClock,
  MessageSquarePlus,
  History,
  Eye,
  User,
  RotateCcw,
  BellOff,
  X,
  AlertTriangle,
} from "lucide-react";
import {
  InvoiceEntity,
  EmiPlanEntity,
  CustomerEntity,
  ServiceEntity,
  PaymentEntity,
  formatPaise,
  rupeesToPaise,
} from "@/types/admin";
import { recordInvoicePartPayment, updateInvoiceDueDate } from "@/lib/data/invoices";
import {
  getEmiPlans,
  getEmiPlansPage,
  createEmiPlan,
  generateEmiInstalmentInvoice,
  recordEmiInstalmentCollection,
  amendEmiSchedule,
  settleEmiEarly,
  CreditAgingReport,
  CreateEmiPlanInput,
} from "@/lib/data/credit-emi";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getPayments } from "@/lib/data/payments";
import {
  getPaymentFollowups,
  recordPaymentFollowup,
  updateNotificationState,
  PaymentFollowupRecord,
} from "@/lib/data/alerts";

type PaymentMode = "BANK_TRANSFER" | "CASH";

function getAgeingBucket(dueDate: string): "0_30" | "31_60" | "61_90" | "90_PLUS" {
  const daysPast = Math.max(
    0,
    Math.floor((Date.now() - new Date(dueDate).getTime()) / (1000 * 60 * 60 * 24))
  );
  if (daysPast <= 30) return "0_30";
  if (daysPast <= 60) return "31_60";
  if (daysPast <= 90) return "61_90";
  return "90_PLUS";
}

function getAlertKeyForInvoice(inv: InvoiceEntity, todayStr: string): string {
  return inv.dueDate < todayStr || inv.status === "OVERDUE"
    ? `alert-ovd-${inv.id}`
    : `alert-due-${inv.id}`;
}

export default function CreditEmiPage() {
  const todayStr = useMemo(() => getBusinessDateString(), []);

  const [activeTab, setActiveTab] = useState<"CREDIT" | "EMI">("EMI");
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Core Data
  const allCreditInvoices = useMemo<InvoiceEntity[]>(() => [], []);
  const [agingReport] = useState<CreditAgingReport | null>(null);
  const [emiPlans, setEmiPlans] = useState<EmiPlanEntity[]>([]);
  const [emiTotalCount, setEmiTotalCount] = useState(0);
  const [emiSearch, setEmiSearch] = useState("");
  const [emiSearchDebounced, setEmiSearchDebounced] = useState("");
  const [emiStatusFilter, setEmiStatusFilter] = useState<"ALL" | EmiPlanEntity["status"]>("ALL");
  const [emiDatePreset, setEmiDatePreset] = useState<AdminDatePreset>("ALL");
  const [emiDateFrom, setEmiDateFrom] = useState("");
  const [emiDateTo, setEmiDateTo] = useState("");
  const [emiCustomerFilter, setEmiCustomerFilter] = useState("ALL");
  const [emiPage, setEmiPage] = useState(1);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);

  // Credit Filters
  const [creditView, setCreditView] = useState<"OUTSTANDING" | "SETTLED" | "ALL">("OUTSTANDING");
  const [searchQuery, setSearchQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [bucketFilter, setBucketFilter] = useState<"ALL" | "0_30" | "31_60" | "61_90" | "90_PLUS">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const emiDateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(emiDatePreset, new Date(), { from: emiDateFrom, to: emiDateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid due-date range." }; }
  }, [emiDatePreset, emiDateFrom, emiDateTo]);

  // Record Payment Modal (Credit)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceEntity | null>(null);
  const [payRupees, setPayRupees] = useState<number>(0);
  const [payDate, setPayDate] = useState<string>(todayStr);
  const [payMode, setPayMode] = useState<PaymentMode>("BANK_TRANSFER");
  const [payReference, setPayReference] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payIdempotencyKey, setPayIdempotencyKey] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // View Invoice Modal
  const [viewingInvoice, setViewingInvoice] = useState<InvoiceEntity | null>(null);

  // Payment History Modal (Lazy fetched)
  const [historyInvoice, setHistoryInvoice] = useState<InvoiceEntity | null>(null);
  const [historyPayments, setHistoryPayments] = useState<PaymentEntity[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Edit Due Date Modal
  const [dueDateInvoice, setDueDateInvoice] = useState<InvoiceEntity | null>(null);
  const [newDueDate, setNewDueDate] = useState("");
  const [dueDateReason, setDueDateReason] = useState("");
  const [dueDateError, setDueDateError] = useState<string | null>(null);
  const [isSavingDueDate, setIsSavingDueDate] = useState(false);

  // Follow-ups & Reminders Modal (Lazy fetched)
  const [followupInvoice, setFollowupInvoice] = useState<InvoiceEntity | null>(null);
  const [followups, setFollowups] = useState<PaymentFollowupRecord[]>([]);
  const [loadingFollowups, setLoadingFollowups] = useState(false);
  const [followupChannel, setFollowupChannel] = useState<"CALL" | "MESSAGE" | "NOTE">("CALL");
  const [followupRemark, setFollowupRemark] = useState("");
  const [followupPromisedDate, setFollowupPromisedDate] = useState("");
  const [followupError, setFollowupError] = useState<string | null>(null);
  const [isSavingFollowup, setIsSavingFollowup] = useState(false);

  // Create EMI Plan Modal
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [emiCustomerId, setEmiCustomerId] = useState("");
  const [emiServiceId, setEmiServiceId] = useState("");
  const [emiDivision, setEmiDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [emiPrincipalRupees, setEmiPrincipalRupees] = useState(60000);
  const [emiDownPaymentRupees, setEmiDownPaymentRupees] = useState(10000);
  const [emiChargeType, setEmiChargeType] = useState<"FLAT_RUPEE" | "PERCENTAGE">("FLAT_RUPEE");
  const [emiChargeValue, setEmiChargeValue] = useState(0);
  const [emiMonths, setEmiMonths] = useState(5);
  const [emiStartDate, setEmiStartDate] = useState(todayStr);
  const [createEmiError, setCreateEmiError] = useState<string | null>(null);
  const [isCreatingEmi, setIsCreatingEmi] = useState(false);

  // Collect EMI Instalment Modal
  const [collectTarget, setCollectTarget] = useState<{ emi: EmiPlanEntity; instId: string; instNum: number; amountPaise: number } | null>(null);
  const [collectMode, setCollectMode] = useState<PaymentMode>("BANK_TRANSFER");
  const [collectDate, setCollectDate] = useState(todayStr);
  const [collectRef, setCollectRef] = useState("");
  const [collectError, setCollectError] = useState<string | null>(null);
  const [isCollectingInst, setIsCollectingInst] = useState(false);

  // Amend EMI Modal
  const [editingEmi, setEditingEmi] = useState<EmiPlanEntity | null>(null);
  const [emiAmendReason, setEmiAmendReason] = useState("");
  const [emiAmendRows, setEmiAmendRows] = useState<
    { instalmentId: string; instalmentNumber: number; dueDate: string; amountRupees: number }[]
  >([]);
  const [emiError, setEmiError] = useState<string | null>(null);
  const [isAmendingEmi, setIsAmendingEmi] = useState(false);
  const [busyEmiId, setBusyEmiId] = useState<string | null>(null);
  const [earlySettleTarget, setEarlySettleTarget] = useState<EmiPlanEntity | null>(null);

  // Load static reference lists once + handle ?tab=EMI&customerId=
  useEffect(() => {
    const sp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const qTab = sp?.get("tab");
    const qCus = sp?.get("customerId");
    if (qTab === "EMI") {
      setActiveTab("EMI");
    }
    if (qCus) {
      setEmiCustomerId(qCus);
      setCustomerFilter(qCus);
      setEmiCustomerFilter(qCus);
    }

    Promise.all([getCustomers(), getServices().catch(() => [])])
      .then(([cusRes, srvRes]) => {
        setCustomers(cusRes.customers);
        setServices(srvRes);
        if (cusRes.customers.length > 0) {
          setEmiCustomerId((prev) => prev || cusRes.customers[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const loadDivisionData = useCallback(async () => {
    setLoading(true);
    try {
      const result = emiDateRange.error
        ? { plans: [], totalCount: 0 }
        : await getEmiPlansPage(division, emiCustomerFilter === "ALL" ? undefined : emiCustomerFilter, { query: emiSearchDebounced, dateFrom: emiDateRange.range.from, dateTo: emiDateRange.range.to, status: emiStatusFilter }, emiPage, 20);
      setEmiPlans(result.plans);
      setEmiTotalCount(result.totalCount);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed to load EMI schedules.");
    } finally {
      setLoading(false);
    }
  }, [division, emiCustomerFilter, emiDateRange, emiSearchDebounced, emiStatusFilter, emiPage]);

  useEffect(() => {
    loadDivisionData();
  }, [loadDivisionData]);

  useEffect(() => { const timer = window.setTimeout(() => setEmiSearchDebounced(emiSearch), 300); return () => window.clearTimeout(timer); }, [emiSearch]);

  // Authoritative Credit KPIs
  const creditKpis = useMemo(() => {
    let totalIssuedPaise = 0;
    let totalCollectedPaise = 0;
    let totalOutstandingPaise = 0;
    let totalOverduePaise = 0;
    let outstandingCount = 0;
    let settledCount = 0;

    for (const inv of allCreditInvoices) {
      totalIssuedPaise += inv.totalPaise;
      totalCollectedPaise += inv.paidPaise;
      totalOutstandingPaise += inv.balancePaise;
      if (inv.balancePaise > 0) {
        outstandingCount++;
        if (inv.dueDate < todayStr || inv.status === "OVERDUE") {
          totalOverduePaise += inv.balancePaise;
        }
      } else {
        settledCount++;
      }
    }
    return {
      totalIssuedPaise,
      totalCollectedPaise,
      totalOutstandingPaise,
      totalOverduePaise,
      outstandingCount,
      settledCount,
    };
  }, [allCreditInvoices, todayStr]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCreditInvoices.filter((inv) => {
      if (creditView === "OUTSTANDING" && inv.balancePaise <= 0) return false;
      if (creditView === "SETTLED" && inv.balancePaise > 0) return false;
      if (customerFilter !== "ALL" && inv.customerId !== customerFilter) return false;
      if (statusFilter !== "ALL") {
        const isOverdue = inv.balancePaise > 0 && (inv.dueDate < todayStr || inv.status === "OVERDUE");
        if (statusFilter === "OVERDUE" && !isOverdue) return false;
        if (statusFilter !== "OVERDUE" && inv.status !== statusFilter) return false;
      }
      if (bucketFilter !== "ALL") {
        if (inv.balancePaise <= 0) return false;
        if (getAgeingBucket(inv.dueDate) !== bucketFilter) return false;
      }
      if (dateFrom && inv.dueDate < dateFrom) return false;
      if (dateTo && inv.dueDate > dateTo) return false;
      const customerCode = customers.find((customer) => customer.id === inv.customerId)?.code || "";
      if (q && ![inv.invoiceNumber, inv.customerName || "", customerCode].some((value) => value.toLocaleLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [allCreditInvoices, customers, creditView, customerFilter, statusFilter, bucketFilter, dateFrom, dateTo, searchQuery, todayStr]);

  const outstandingInvoices = useMemo(
    () => allCreditInvoices.filter((i) => i.balancePaise > 0),
    [allCreditInvoices]
  );
  const emiTotalPages = Math.max(1, Math.ceil(emiTotalCount / 20));
  const visibleEmiPlans = emiPlans;

  const openRecordPaymentModal = (inv?: InvoiceEntity) => {
    const target = inv || outstandingInvoices[0] || null;
    setSelectedInvoice(target);
    setPayRupees(target ? target.balancePaise / 100 : 0);
    setPayDate(todayStr);
    setPayMode("BANK_TRANSFER");
    setPayReference("");
    setPayNotes("");
    setPayIdempotencyKey(`cr-pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setPayError(null);
    setPaymentModalOpen(true);
  };

  const handleRecordPartPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || isSubmittingPay) return;
    setPayError(null);

    const amountPaise = rupeesToPaise(payRupees);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      setPayError("Payment amount must be greater than ₹0.");
      return;
    }
    if (amountPaise > selectedInvoice.balancePaise) {
      setPayError(
        `Excessive payment rejected: amount exceeds outstanding balance of ${formatPaise(selectedInvoice.balancePaise)}.`
      );
      return;
    }

    setIsSubmittingPay(true);
    try {
      const combinedNote = [payReference.trim(), payNotes.trim()].filter(Boolean).join(" — ") || "Credit invoice payment";
      await recordInvoicePartPayment(selectedInvoice.id, amountPaise, payMode, combinedNote, {
        paymentDate: payDate,
        idempotencyKey: payIdempotencyKey,
      });
      setPaymentModalOpen(false);
      setSelectedInvoice(null);
      setBannerSuccess(`Recorded ${formatPaise(amountPaise)} payment against ${selectedInvoice.invoiceNumber}.`);
      await loadDivisionData();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Failed to record payment.");
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const openPaymentHistory = async (inv: InvoiceEntity) => {
    setHistoryInvoice(inv);
    setHistoryPayments([]);
    setLoadingHistory(true);
    try {
      const allPays = await getPayments(division);
      setHistoryPayments(allPays.filter((p) => p.invoiceId === inv.id));
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed to load payment history.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const openDueDateModal = (inv: InvoiceEntity) => {
    setDueDateInvoice(inv);
    setNewDueDate(inv.dueDate);
    setDueDateReason("");
    setDueDateError(null);
  };

  const handleSaveDueDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueDateInvoice || isSavingDueDate) return;
    setDueDateError(null);
    setIsSavingDueDate(true);
    try {
      await updateInvoiceDueDate({
        invoiceId: dueDateInvoice.id,
        newDueDate,
        reason: dueDateReason,
      });
      setBannerSuccess(`Updated due date for ${dueDateInvoice.invoiceNumber} to ${newDueDate}.`);
      setDueDateInvoice(null);
      await loadDivisionData();
    } catch (err) {
      setDueDateError(err instanceof Error ? err.message : "Failed to update due date.");
    } finally {
      setIsSavingDueDate(false);
    }
  };

  const openFollowupModal = async (inv: InvoiceEntity) => {
    setFollowupInvoice(inv);
    setFollowupRemark("");
    setFollowupPromisedDate("");
    setFollowupError(null);
    setLoadingFollowups(true);
    try {
      const key = getAlertKeyForInvoice(inv, todayStr);
      const list = await getPaymentFollowups(key);
      setFollowups(list);
    } catch (err) {
      setFollowupError(err instanceof Error ? err.message : "Failed to load follow-ups.");
    } finally {
      setLoadingFollowups(false);
    }
  };

  const handleAddFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followupInvoice || isSavingFollowup) return;
    setFollowupError(null);
    setIsSavingFollowup(true);
    try {
      const key = getAlertKeyForInvoice(followupInvoice, todayStr);
      const created = await recordPaymentFollowup({
        alertKey: key,
        customerId: followupInvoice.customerId,
        channel: followupChannel,
        remark: followupRemark,
        promisedDate: followupPromisedDate || undefined,
      });
      setFollowups((prev) => [created, ...prev]);
      setFollowupRemark("");
      setFollowupPromisedDate("");
    } catch (err) {
      setFollowupError(err instanceof Error ? err.message : "Failed to save follow-up.");
    } finally {
      setIsSavingFollowup(false);
    }
  };

  const handleSnoozeReminder = async () => {
    if (!followupInvoice || followupInvoice.balancePaise <= 0) return;
    setFollowupError(null);
    try {
      const key = getAlertKeyForInvoice(followupInvoice, todayStr);
      await updateNotificationState(key, "SNOOZED");
      setBannerSuccess(`Snoozed reminder for ${followupInvoice.invoiceNumber} for 24 hours (no payment fabricated).`);
    } catch (err) {
      setFollowupError(err instanceof Error ? err.message : "Failed to snooze reminder.");
    }
  };

  // EMI Instalment Live Calculator Preview
  const emiCalculator = useMemo(() => {
    const principalPaise = rupeesToPaise(emiPrincipalRupees || 0);
    const downPaise = rupeesToPaise(emiDownPaymentRupees || 0);
    let chargePaise = 0;
    if (emiChargeType === "FLAT_RUPEE") {
      chargePaise = rupeesToPaise(emiChargeValue || 0);
    } else {
      chargePaise = Math.round((principalPaise * (emiChargeValue || 0)) / 100);
    }
    const financedPaise = Math.max(0, principalPaise - downPaise + chargePaise);
    const months = Math.max(2, emiMonths || 2);
    const basePaise = Math.floor(financedPaise / months);
    const lastPaise = financedPaise - basePaise * (months - 1);
    return { chargePaise, financedPaise, basePaise, lastPaise };
  }, [emiPrincipalRupees, emiDownPaymentRupees, emiChargeType, emiChargeValue, emiMonths]);

  const handleCreateEmi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emiCustomerId || isCreatingEmi) return;
    setCreateEmiError(null);
    if (emiCalculator.financedPaise <= 0) {
      setCreateEmiError("Financed amount after down payment must be greater than ₹0.");
      return;
    }
    setIsCreatingEmi(true);
    try {
      const selectedSrv = services.find((s) => s.id === emiServiceId);
      const payload: CreateEmiPlanInput = {
        customerId: emiCustomerId,
        serviceId: emiServiceId || undefined,
        serviceName: selectedSrv?.name,
        businessDivision: emiDivision,
        totalPrincipalPaise: rupeesToPaise(emiPrincipalRupees),
        downPaymentPaise: rupeesToPaise(emiDownPaymentRupees),
        chargeType: emiChargeType,
        chargeValue: emiChargeValue,
        durationMonths: emiMonths,
        startDate: emiStartDate,
        idempotencyKey: getPersistentRequestKey("cenexa:admin:pending-emi-create"),
      };
      await createEmiPlan(payload);
      clearPersistentRequestKey("cenexa:admin:pending-emi-create");
      setIsEmiModalOpen(false);
      setBannerSuccess("EMI schedule created.");
      await loadDivisionData();
    } catch (err) {
      setCreateEmiError(err instanceof Error ? err.message : "Failed to create EMI plan.");
    } finally {
      setIsCreatingEmi(false);
    }
  };

  const handleCollectInstalment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget || isCollectingInst) return;
    setCollectError(null);
    setIsCollectingInst(true);
    try {
      await recordEmiInstalmentCollection({
        emiId: collectTarget.emi.id,
        instalmentId: collectTarget.instId,
        paymentMode: collectMode,
        paymentDate: collectDate,
        referenceNote: collectRef.trim() || `EMI #${collectTarget.instNum} collection`,
      });
      setBannerSuccess(
        `Collected instalment #${collectTarget.instNum} (${formatPaise(collectTarget.amountPaise)}) for ${collectTarget.emi.emiNumber}.`
      );
      setCollectTarget(null);
      await loadDivisionData();
    } catch (err) {
      setCollectError(err instanceof Error ? err.message : "Failed to collect instalment.");
    } finally {
      setIsCollectingInst(false);
    }
  };

  const handleExportCsv = async (format: ReportFormat) => {
    if (activeTab === "CREDIT") {
      const headers = ["Invoice No", "Customer", "Type", "Division", "Issue Date", "Due Date", "Total (INR)", "Paid (INR)", "Balance (INR)", "Status"];
      const rows = filteredInvoices.map((inv) => [
        inv.invoiceNumber,
        inv.customerName,
        inv.invoiceType,
        inv.businessDivision,
        inv.issueDate,
        inv.dueDate,
        inv.totalPaise / 100,
        inv.paidPaise / 100,
        inv.balancePaise / 100,
        inv.status,
      ]);
      await downloadReport(`cenexa-credit-invoices-${todayStr}`, [headers, ...rows], format);
    } else {
      const headers = ["EMI No", "Customer", "Division", "Start Date", "Months", "Principal (INR)", "Down Payment (INR)", "Total Payable (INR)", "Status"];
      const matchingPlans = emiDateRange.error ? [] : await getEmiPlans(division, emiCustomerFilter === "ALL" ? undefined : emiCustomerFilter, { query: emiSearchDebounced, dateFrom: emiDateRange.range.from, dateTo: emiDateRange.range.to, status: emiStatusFilter });
      const rows = matchingPlans.map((e) => [
        e.emiNumber,
        e.customerName,
        e.businessDivision,
        e.startDate,
        String(e.durationMonths),
        e.totalPrincipalPaise / 100,
        e.downPaymentPaise / 100,
        e.totalPayablePaise / 100,
        e.status,
      ]);
      await downloadReport(`cenexa-emi-plans-${todayStr}`, [headers, ...rows], format);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <PiggyBank size={13} />
            <span>FINANCE / RECEIVABLES</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">EMI Schedules</h1>
          <p className="text-xs text-slate-500 mt-1">
            Review existing instalment plans, payment history and upcoming due dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReportExportControls onExport={handleExportCsv} label="Export" />
        </div>
      </div>

      {bannerError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-2"><AlertTriangle size={14} /> {bannerError}</span>
          <button type="button" onClick={() => setBannerError(null)}><X size={14} /></button>
        </div>
      )}
      {bannerSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-2"><CheckCircle2 size={14} /> {bannerSuccess}</span>
          <button type="button" onClick={() => setBannerSuccess(null)}><X size={14} /></button>
        </div>
      )}

      {emiDateRange.error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">{emiDateRange.error}</p>}
      <AdminFilterToolbar
        search={emiSearch}
        onSearchChange={(value) => { setEmiSearch(value); setEmiPage(1); }}
        searchPlaceholder="Search EMI number or customer…"
        datePreset={emiDatePreset}
        onDatePresetChange={(value) => { setEmiDatePreset(value); setEmiPage(1); }}
        dateFrom={emiDateFrom}
        dateTo={emiDateTo}
        onDateFromChange={(value) => { setEmiDateFrom(value); setEmiDatePreset("CUSTOM"); setEmiPage(1); }}
        onDateToChange={(value) => { setEmiDateTo(value); setEmiDatePreset("CUSTOM"); setEmiPage(1); }}
        showCustomerFilter
        customers={customers.map((customer) => ({ id: customer.id, code: customer.code, name: customer.companyName }))}
        customerId={emiCustomerFilter === "ALL" ? "" : emiCustomerFilter}
        onCustomerChange={(value) => { setEmiCustomerFilter(value || "ALL"); setEmiPage(1); }}
        status={emiStatusFilter}
        statuses={[{ value: "ACTIVE", label: "Active" }, { value: "COMPLETED", label: "Completed" }, { value: "DEFAULTED", label: "Defaulted" }]}
        onStatusChange={(value) => { setEmiStatusFilter(value as typeof emiStatusFilter); setEmiPage(1); }}
        onClear={() => { setEmiSearch(""); setEmiDatePreset("ALL"); setEmiDateFrom(""); setEmiDateTo(""); setEmiCustomerFilter("ALL"); setEmiStatusFilter("ALL"); setDivision("COMBINED"); setEmiPage(1); }}
        onExport={handleExportCsv}
        exportLabel="Export"
      />

      {/* Tabs + Division Switch */}
      <div className="flex flex-wrap justify-between items-center gap-3 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("EMI")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "EMI"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            EMI Plans &amp; Schedules ({emiTotalCount})
          </button>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          {(["COMBINED", "WEB_DEV", "DIGITAL_MKT"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => { setDivision(d); setEmiPage(1); }}
              className={`px-3 py-1 rounded-md ${
                division === d ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              {d === "COMBINED" ? "Combined" : d === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "CREDIT" ? (
        <div className="space-y-6">
          {/* Authoritative Credit KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-400">Total Credit Issued</div>
              <div className="text-xl font-bold font-mono text-[#0B1F40] mt-1">
                {formatPaise(creditKpis.totalIssuedPaise)}
              </div>
              <div className="text-[10px] text-slate-500 mt-1">{allCreditInvoices.length} tracked invoices</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-400">Payments Collected</div>
              <div className="text-xl font-bold font-mono text-emerald-600 mt-1">
                {formatPaise(creditKpis.totalCollectedPaise)}
              </div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-1">
                {creditKpis.settledCount} settled invoices preserved
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-400">Outstanding Balance</div>
              <div className="text-xl font-bold font-mono text-[#124BFF] mt-1">
                {formatPaise(creditKpis.totalOutstandingPaise)}
              </div>
              <div className="text-[10px] text-slate-500 mt-1">{creditKpis.outstandingCount} open receivables</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-400">Overdue Credit</div>
              <div className="text-xl font-bold font-mono text-rose-600 mt-1">
                {formatPaise(creditKpis.totalOverduePaise)}
              </div>
              <div className="text-[10px] text-rose-600 font-semibold mt-1">Past due date</div>
            </div>
          </div>

          {/* Ageing Buckets (clickable filters) */}
          {agingReport && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { key: "0_30" as const, label: "0 - 30 Days", val: agingReport.bucket0to30Paise, sub: "Low risk receivables", border: "border-l-emerald-500", subColor: "text-emerald-600" },
                { key: "31_60" as const, label: "31 - 60 Days", val: agingReport.bucket31to60Paise, sub: "Due follow-up", border: "border-l-blue-500", subColor: "text-blue-600" },
                { key: "61_90" as const, label: "61 - 90 Days", val: agingReport.bucket61to90Paise, sub: "Critical collection", border: "border-l-amber-500", subColor: "text-amber-600" },
                { key: "90_PLUS" as const, label: "90+ Days", val: agingReport.bucket90PlusPaise, sub: "Immediate action needed", border: "border-l-rose-500", subColor: "text-rose-600" },
              ].map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setBucketFilter((prev) => (prev === b.key ? "ALL" : b.key))}
                  className={`text-left bg-white p-4 rounded-xl border shadow-sm border-l-4 ${b.border} transition-all ${
                    bucketFilter === b.key ? "ring-2 ring-[#124BFF] border-blue-200" : "border-slate-100 hover:border-slate-200"
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-400">{b.label}</div>
                  <div className="text-lg font-bold font-mono text-[#0B1F40] mt-1">{formatPaise(b.val)}</div>
                  <div className={`text-[10px] font-semibold mt-1 ${b.subColor}`}>
                    {bucketFilter === b.key ? "Filtered (click to clear)" : b.sub}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Search & Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
                {([
                  { key: "OUTSTANDING", label: `Outstanding (${creditKpis.outstandingCount})` },
                  { key: "SETTLED", label: `Settled (${creditKpis.settledCount})` },
                  { key: "ALL", label: `All (${allCreditInvoices.length})` },
                ] as const).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setCreditView(v.key)}
                    className={`px-3 py-1.5 rounded-md ${
                      creditView === v.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search invoice # or customer..."
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
              <select
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="ALL">All Customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="PART_PAID">PART_PAID</option>
                <option value="OVERDUE">OVERDUE</option>
                <option value="PAID">PAID (Settled)</option>
              </select>
              <select
                value={bucketFilter}
                onChange={(e) => setBucketFilter(e.target.value as typeof bucketFilter)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="ALL">All Ageing Buckets</option>
                <option value="0_30">0 – 30 Days</option>
                <option value="31_60">31 – 60 Days</option>
                <option value="61_90">61 – 90 Days</option>
                <option value="90_PLUS">90+ Days</option>
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Due date from"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Due date to"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              />
            </div>
          </div>

          {/* Credit Invoices Table */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <span className="font-bold text-xs text-slate-700">
                Credit Invoices ({filteredInvoices.length})
              </span>
              {(searchQuery || customerFilter !== "ALL" || statusFilter !== "ALL" || bucketFilter !== "ALL" || dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCustomerFilter("ALL");
                    setStatusFilter("ALL");
                    setBucketFilter("ALL");
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="text-[11px] font-semibold text-[#124BFF] hover:underline"
                >
                  Reset Filters
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 text-slate-400 font-semibold text-[11px] border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-3">Invoice No.</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Collected</th>
                    <th className="py-2.5 px-3 text-right">Balance Due</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        Loading credit receivables...
                      </td>
                    </tr>
                  ) : filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center space-y-3">
                        <p className="text-slate-500 font-medium">
                          {allCreditInvoices.length === 0
                            ? "No credit invoices created yet."
                            : "No credit invoices match the active filters."}
                        </p>
                        <div>
                          <Link
                            href="/admin/finance/invoices/new?invoiceType=CREDIT&returnTo=credit-emi"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                          >
                            <Plus size={14} /> Create First Credit Invoice
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      const isOverdue = inv.balancePaise > 0 && (inv.dueDate < todayStr || inv.status === "OVERDUE");
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">
                            <div>{inv.invoiceNumber}</div>
                            <div className="text-[10px] font-sans font-normal text-slate-400">
                              {inv.invoiceType} · {inv.businessDivision === "WEB_DEV" ? "Web" : "Mkt"}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900">{inv.customerName}</td>
                          <td className="py-3 px-3 text-slate-600">
                            <span className={isOverdue ? "text-rose-600 font-bold" : ""}>{inv.dueDate}</span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-700">
                            {formatPaise(inv.totalPaise)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-emerald-600">
                            {formatPaise(inv.paidPaise)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">
                            {formatPaise(inv.balancePaise)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                inv.balancePaise === 0
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : isOverdue
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {isOverdue ? "OVERDUE" : inv.status}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingInvoice(inv)}
                                title="View Invoice"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Eye size={12} />
                              </button>
                              {inv.balancePaise > 0 && (
                                <button
                                  type="button"
                                  onClick={() => openRecordPaymentModal(inv)}
                                  className="px-2.5 py-1 bg-[#124BFF] hover:bg-blue-600 text-white rounded-lg font-bold text-[11px]"
                                >
                                  Record Payment
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openPaymentHistory(inv)}
                                title="Payment History"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <History size={12} />
                              </button>
                              {inv.balancePaise > 0 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openDueDateModal(inv)}
                                    title="Edit Due Date"
                                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  >
                                    <CalendarClock size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openFollowupModal(inv)}
                                    title="Follow-up & Reminders"
                                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  >
                                    <MessageSquarePlus size={12} />
                                  </button>
                                </>
                              )}
                              <a
                                href={`/api/admin/invoices/${inv.id}/pdf`}
                                target="_blank"
                                rel="noreferrer"
                                title="Download PDF"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Download size={12} />
                              </a>
                              <Link
                                href={`/admin/customers/${inv.customerId}`}
                                title="View Customer"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <User size={12} />
                              </Link>
                              {inv.paidPaise > 0 && (
                                <Link
                                  href={`/admin/finance/refunds?customerId=${inv.customerId}&invoiceId=${inv.id}`}
                                  title="Issue Refund"
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                >
                                  <RotateCcw size={12} />
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* EMI Plans Tab */
        <div className="space-y-4">
          {loading ? (
            <div role="status" className="rounded-2xl border border-slate-100 bg-white p-10 text-center text-sm text-slate-500">Loading EMI schedules…</div>
          ) : emiTotalCount === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-600">No matching EMI schedules.</p>
              <p className="text-xs text-slate-400">New instalment schedules will be created from the invoice workflow.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleEmiPlans.map((emi) => (
                <div key={emi.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#124BFF]">{emi.emiNumber}</span>
                      <h3 className="font-bold text-slate-900 text-sm">{emi.customerName}</h3>
                      <span className="text-[11px] text-slate-400">
                        Duration: {emi.durationMonths} Months ({emi.status})
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">
                        {emi.scheduleSource === "INVOICE_PAYMENT_PLAN" ? "Next Instalment" : "Monthly Instalment"}
                      </div>
                      <div className="text-base font-bold font-mono text-emerald-600">
                        {emi.scheduleSource === "INVOICE_PAYMENT_PLAN"
                          ? formatPaise(emi.instalments.find((inst) => inst.status !== "PAID")?.amountPaise ?? 0)
                          : `${formatPaise(emi.monthlyInstalmentPaise)} / mo`}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400 font-semibold">Principal</div>
                      <div className="font-bold font-mono text-slate-800">{formatPaise(emi.totalPrincipalPaise)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-semibold">Initial Amount · Receipt Not Linked</div>
                      <div className="font-bold font-mono text-slate-800">{formatPaise(emi.downPaymentPaise)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-semibold">Total Payable</div>
                      <div className="font-bold font-mono text-[#0B1F40]">{formatPaise(emi.totalPayablePaise)}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-bold text-slate-700">
                      {emi.scheduleSource === "INVOICE_PAYMENT_PLAN" ? "Payment Schedule" : "Monthly Schedule"}
                    </div>
                    <div className="space-y-1">
                      {emi.instalments.map((inst) => (
                        <div
                          key={inst.id}
                          className="flex justify-between items-center text-xs p-2 bg-white rounded-lg border border-slate-100"
                        >
                          <span className="font-medium text-slate-700">
                            Instalment #{inst.instalmentNumber} (Due: {inst.dueDate})
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">
                              {formatPaise(inst.amountPaise)}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                inst.status === "PAID"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {inst.status}
                            </span>
                            <button
                              type="button"
                              disabled={busyEmiId === inst.id}
                              onClick={async () => {
                                setBusyEmiId(inst.id);
                                try {
                                  const { invoiceId } = await generateEmiInstalmentInvoice(emi.id, inst.id, true);
                                  window.open(`/api/admin/invoices/${invoiceId}/pdf`, "_blank");
                                  await loadDivisionData();
                                } catch (err) {
                                  setBannerError(err instanceof Error ? err.message : "Failed to generate instalment invoice.");
                                } finally {
                                  setBusyEmiId(null);
                                }
                              }}
                              className="px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <FileText size={10} /> Invoice
                            </button>
                            {inst.status !== "PAID" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCollectTarget({
                                    emi,
                                    instId: inst.id,
                                    instNum: inst.instalmentNumber,
                                    amountPaise: inst.amountPaise,
                                  });
                                  setCollectMode("BANK_TRANSFER");
                                  setCollectDate(todayStr);
                                  setCollectRef("");
                                  setCollectError(null);
                                }}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                              >
                                <CheckCircle2 size={10} /> Collect
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-600">
                      Instalment receipts recorded: <strong>{formatPaise(summarizeEmiSettlement(emi).recordedInstalmentsPaise)}</strong>
                      {emi.downPaymentPaise > 0 && <span className="ml-2 text-amber-700">Verify the initial amount against the payment ledger.</span>}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {emi.status !== "COMPLETED" && !emi.instalments.every((i) => i.status === "PAID") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmi(emi);
                              setEmiAmendReason("");
                              setEmiError(null);
                              setEmiAmendRows(
                                emi.instalments
                                  .filter((i) => i.status !== "PAID")
                                  .map((i) => ({
                                    instalmentId: i.id,
                                    instalmentNumber: i.instalmentNumber,
                                    dueDate: i.dueDate,
                                    amountRupees: i.amountPaise / 100,
                                  }))
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <Pencil size={11} /> Amend Schedule
                          </button>
                          <button
                            type="button"
                            disabled={busyEmiId === emi.id}
                            onClick={() => setEarlySettleTarget(emi)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <CheckCircle2 size={11} /> Early Settle
                          </button>
                        </>
                      )}
                      {emi.status === "COMPLETED" || emi.instalments.every((i) => i.status === "PAID") ? (
                        <a
                          href={`/api/admin/emi/${emi.id}/consolidated-pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#0B1F40] text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
                        >
                          <Download size={12} /> Final Consolidated Statement (PDF)
                        </a>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium">
                          Consolidated document after settlement
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!loading && emiTotalCount > 0 && <div className="flex items-center justify-between text-xs text-slate-600"><span>{emiTotalCount} matching EMI schedules · Page {emiPage} of {emiTotalPages}</span><div className="flex gap-2"><button type="button" disabled={emiPage <= 1} onClick={() => setEmiPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={emiPage >= emiTotalPages} onClick={() => setEmiPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>}
        </div>
      )}

      {/* Record Credit Payment Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Record Credit Payment</h2>
              <button type="button" onClick={() => setPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            {payError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                {payError}
              </div>
            )}

            <form onSubmit={handleRecordPartPayment} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Select Outstanding Invoice</label>
                <select
                  value={selectedInvoice?.id || ""}
                  onChange={(e) => {
                    const found = outstandingInvoices.find((i) => i.id === e.target.value) || null;
                    setSelectedInvoice(found);
                    setPayRupees(found ? found.balancePaise / 100 : 0);
                    setPayError(null);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {outstandingInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.customerName} (Due {formatPaise(inv.balancePaise)})
                    </option>
                  ))}
                </select>
              </div>

              {selectedInvoice && (
                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400">Original Total</div>
                    <div className="font-mono font-bold text-slate-800">{formatPaise(selectedInvoice.totalPaise)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Received</div>
                    <div className="font-mono font-bold text-emerald-600">
                      {formatPaise(selectedInvoice.paidPaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Balance</div>
                    <div className="font-mono font-bold text-rose-600">{formatPaise(selectedInvoice.balancePaise)}</div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Amount (₹)</label>
                  <NumericInput
                    step="0.01"
                    min={0.01}
                    value={payRupees}
                    onValueChange={setPayRupees}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Payment Mode</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Transaction Reference</label>
                <input
                  type="text"
                  placeholder="e.g. UTR / UPI Ref #"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional payment note"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPay || !selectedInvoice}
                  className="px-4 py-2 font-bold text-white bg-[#124BFF] hover:bg-blue-600 disabled:opacity-50 rounded-lg"
                >
                  {isSubmittingPay ? "Recording..." : "Confirm Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono font-bold text-[#124BFF]">{viewingInvoice.invoiceNumber}</span>
                <h2 className="text-base font-bold text-slate-900">{viewingInvoice.customerName}</h2>
              </div>
              <button type="button" onClick={() => setViewingInvoice(null)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl">
              <div><span className="text-slate-400 block">Issue Date</span><strong>{viewingInvoice.issueDate}</strong></div>
              <div><span className="text-slate-400 block">Due Date</span><strong>{viewingInvoice.dueDate}</strong></div>
              <div><span className="text-slate-400 block">Status</span><strong>{viewingInvoice.status}</strong></div>
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
              {viewingInvoice.items.map((it) => (
                <div key={it.id} className="p-2.5 flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-slate-800">{it.description}</div>
                    <div className="text-[10px] text-slate-400">Qty {it.quantity} × {formatPaise(it.ratePaise)}</div>
                  </div>
                  <div className="font-mono font-bold text-slate-900">{formatPaise(it.amountPaise)}</div>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-right font-mono">
              <div>Subtotal: {formatPaise(viewingInvoice.subtotalPaise)}</div>
              {viewingInvoice.discountPaise > 0 && <div>Discount: -{formatPaise(viewingInvoice.discountPaise)}</div>}
              {viewingInvoice.gstEnabled && <div>GST: {formatPaise(viewingInvoice.totalTaxPaise)}</div>}
              <div className="text-sm font-bold text-[#0B1F40]">Total: {formatPaise(viewingInvoice.totalPaise)}</div>
              <div className="text-emerald-600">Collected: {formatPaise(viewingInvoice.paidPaise)}</div>
              <div className="text-rose-600 font-bold">Balance: {formatPaise(viewingInvoice.balancePaise)}</div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <a
                href={`/api/admin/invoices/${viewingInvoice.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-lg border border-slate-200 font-bold inline-flex items-center gap-1"
              >
                <Download size={12} /> Download PDF
              </a>
              <button type="button" onClick={() => setViewingInvoice(null)} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment History Modal */}
      {historyInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Payment History — {historyInvoice.invoiceNumber}
              </h2>
              <button type="button" onClick={() => setHistoryInvoice(null)}><X size={16} /></button>
            </div>
            {loadingHistory ? (
              <p className="py-6 text-center text-slate-400">Loading receipts...</p>
            ) : historyPayments.length === 0 ? (
              <p className="py-6 text-center text-slate-400">No payments recorded yet for this invoice.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-64 overflow-y-auto">
                {historyPayments.map((p) => (
                  <div key={p.id} className="p-3 flex justify-between items-center">
                    <div>
                      <div className="font-mono font-bold text-[#124BFF]">{p.paymentNumber}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.paymentDate} · {p.paymentMode} {p.referenceNote ? `· ${p.referenceNote}` : ""}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-emerald-600">{formatPaise(p.amountPaise)}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={() => setHistoryInvoice(null)} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Due Date Modal */}
      {dueDateInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Edit Due Date — {dueDateInvoice.invoiceNumber}</h2>
              <button type="button" onClick={() => setDueDateInvoice(null)}><X size={16} /></button>
            </div>
            {dueDateError && <div className="p-2 rounded bg-rose-50 text-rose-700 font-semibold">{dueDateError}</div>}
            <form onSubmit={handleSaveDueDate} className="space-y-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">New Due Date</label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Audit Reason *</label>
                <input
                  type="text"
                  value={dueDateReason}
                  onChange={(e) => setDueDateReason(e.target.value)}
                  placeholder="e.g. Customer requested 15-day extension"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDueDateInvoice(null)} className="px-4 py-2 rounded-lg border border-slate-200 font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={isSavingDueDate} className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50">
                  {isSavingDueDate ? "Saving..." : "Update Due Date"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credit Reminders & Follow-up Modal */}
      {followupInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Credit Reminder &amp; Follow-up — {followupInvoice.invoiceNumber}
                </h2>
                <p className="text-slate-500">
                  Outstanding: <strong className="text-rose-600">{formatPaise(followupInvoice.balancePaise)}</strong> · Due: {followupInvoice.dueDate}
                </p>
              </div>
              <button type="button" onClick={() => setFollowupInvoice(null)}><X size={16} /></button>
            </div>

            {followupError && <div className="p-2 rounded bg-rose-50 text-rose-700 font-semibold">{followupError}</div>}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const inv = followupInvoice;
                  setFollowupInvoice(null);
                  openDueDateModal(inv);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold inline-flex items-center gap-1"
              >
                <CalendarClock size={12} /> Configure Due Date
              </button>
              <button
                type="button"
                onClick={handleSnoozeReminder}
                className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 font-semibold inline-flex items-center gap-1"
              >
                <BellOff size={12} /> Snooze 24h
              </button>
              <button
                type="button"
                onClick={() => {
                  const inv = followupInvoice;
                  setFollowupInvoice(null);
                  openRecordPaymentModal(inv);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
              >
                <IndianRupee size={12} /> Record Payment
              </button>
            </div>

            <form onSubmit={handleAddFollowup} className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={followupChannel}
                  onChange={(e) => setFollowupChannel(e.target.value as "CALL" | "MESSAGE" | "NOTE")}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="CALL">Phone Call</option>
                  <option value="MESSAGE">WhatsApp / Message</option>
                  <option value="NOTE">Internal Note</option>
                </select>
                <input
                  type="date"
                  value={followupPromisedDate}
                  onChange={(e) => setFollowupPromisedDate(e.target.value)}
                  title="Promised payment date"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder="Log follow-up remark or customer commitment..."
                value={followupRemark}
                onChange={(e) => setFollowupRemark(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingFollowup}
                  className="px-3.5 py-1.5 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                >
                  {isSavingFollowup ? "Saving..." : "Save Follow-up"}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <div className="font-bold text-slate-700">Follow-up History</div>
              {loadingFollowups ? (
                <p className="text-slate-400">Loading history...</p>
              ) : followups.length === 0 ? (
                <p className="text-slate-400">No follow-ups recorded yet.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {followups.map((f) => (
                    <div key={f.id} className="p-2 rounded-lg border border-slate-100 bg-white">
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span className="font-bold text-slate-700">{f.channel}</span>
                        <span>{f.createdAt.slice(0, 10)}</span>
                      </div>
                      <p className="text-slate-700 mt-0.5">{f.remark}</p>
                      {f.promisedDate && (
                        <div className="text-[10px] text-blue-600 font-semibold mt-0.5">
                          Promised Payment Date: {f.promisedDate}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Amend EMI Schedule Modal */}
      {editingEmi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Amend Future EMI Schedule — {editingEmi.emiNumber}</h2>
            {emiError && <div className="p-2 rounded bg-rose-50 text-xs text-rose-700 font-semibold">{emiError}</div>}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isAmendingEmi) return;
                setEmiError(null);
                setIsAmendingEmi(true);
                try {
                  await amendEmiSchedule({
                    emiId: editingEmi.id,
                    reason: emiAmendReason,
                    updates: emiAmendRows.map((r) => ({
                      instalmentId: r.instalmentId,
                      dueDate: r.dueDate,
                      amountPaise: rupeesToPaise(r.amountRupees),
                    })),
                  });
                  setEditingEmi(null);
                  setBannerSuccess(`Amended schedule for ${editingEmi.emiNumber}.`);
                  await loadDivisionData();
                } catch (err) {
                  setEmiError(err instanceof Error ? err.message : "Failed to amend EMI schedule.");
                } finally {
                  setIsAmendingEmi(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Audit reason for schedule amendment *"
                value={emiAmendReason}
                onChange={(e) => setEmiAmendReason(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {emiAmendRows.map((row, idx) => (
                  <div key={row.instalmentId} className="flex items-center gap-2">
                    <span className="w-16 font-mono font-bold text-slate-600">#{row.instalmentNumber}</span>
                    <input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) =>
                        setEmiAmendRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, dueDate: e.target.value } : x))
                        )
                      }
                      className="flex-1 h-8 px-2 rounded border border-slate-200"
                    />
                    <NumericInput
                      min="1"
                      value={row.amountRupees}
                      onValueChange={(value) => setEmiAmendRows((prev) => prev.map((x, i) => (i === idx ? { ...x, amountRupees: value } : x)))}
                      className="w-28 h-8 px-2 rounded border border-slate-200 font-mono text-right"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingEmi(null)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={isAmendingEmi} className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50">
                  {isAmendingEmi ? "Saving..." : "Save Schedule Amendment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect EMI Instalment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Collect Instalment #{collectTarget.instNum} — {collectTarget.emi.emiNumber}
              </h2>
              <button type="button" onClick={() => setCollectTarget(null)}><X size={16} /></button>
            </div>
            <p className="text-slate-500">
              Amount: <strong className="font-mono text-emerald-600">{formatPaise(collectTarget.amountPaise)}</strong>
            </p>
            {collectError && <div className="p-2 rounded bg-rose-50 text-rose-700 font-semibold">{collectError}</div>}
            <form onSubmit={handleCollectInstalment} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Payment Mode</label>
                  <select
                    value={collectMode}
                    onChange={(e) => setCollectMode(e.target.value as PaymentMode)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Reference / Note</label>
                <input
                  type="text"
                  value={collectRef}
                  onChange={(e) => setCollectRef(e.target.value)}
                  placeholder="Optional UTR / receipt reference"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCollectTarget(null)} className="px-4 py-2 rounded-lg border border-slate-200 font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={isCollectingInst} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-50">
                  {isCollectingInst ? "Recording..." : "Confirm Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create EMI Modal */}
      {isEmiModalOpen && (
        <AdminDialog open onClose={() => { if (!isCreatingEmi) setIsEmiModalOpen(false); }} size="large" label="Create EMI plan">
            <div className="admin-dialog__header">
              <h2 className="text-base font-bold text-slate-900">Create New EMI Plan</h2>
              <button type="button" onClick={() => setIsEmiModalOpen(false)} disabled={isCreatingEmi} aria-label="Close EMI form" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateEmi} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3 text-xs">
              {createEmiError && <div role="alert" className="p-2 rounded bg-rose-50 text-xs text-rose-700 font-semibold">{createEmiError}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Customer *</label>
                  <select
                    value={emiCustomerId}
                    onChange={(e) => setEmiCustomerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    required
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Service (Optional)</label>
                  <select
                    value={emiServiceId}
                    onChange={(e) => {
                      const sid = e.target.value;
                      setEmiServiceId(sid);
                      const srv = services.find((s) => s.id === sid);
                      if (srv) {
                        setEmiDivision(srv.businessDivision);
                        if (srv.defaultPricePaise > 0) {
                          setEmiPrincipalRupees(srv.defaultPricePaise / 100);
                        }
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">Custom / Manual Amount</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatPaise(s.defaultPricePaise)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Division</label>
                  <select
                    value={emiDivision}
                    onChange={(e) => setEmiDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Total Amount (₹)</label>
                  <NumericInput
                    min={1}
                    value={emiPrincipalRupees}
                    onValueChange={setEmiPrincipalRupees}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Down Payment (₹)</label>
                  <NumericInput
                    min={0}
                    value={emiDownPaymentRupees}
                    onValueChange={setEmiDownPaymentRupees}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Tenure (Mo)</label>
                  <NumericInput
                    min={2}
                    max={36}
                    integerOnly
                    value={emiMonths}
                    onValueChange={setEmiMonths}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Charge Type</label>
                  <select
                    value={emiChargeType}
                    onChange={(e) => setEmiChargeType(e.target.value as "FLAT_RUPEE" | "PERCENTAGE")}
                    className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="FLAT_RUPEE">Flat ₹</option>
                    <option value="PERCENTAGE">%</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Charges</label>
                  <NumericInput
                    min={0}
                    value={emiChargeValue}
                    onValueChange={setEmiChargeValue}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={emiStartDate}
                    onChange={(e) => setEmiStartDate(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-200"
                    required
                  />
                </div>
              </div>

              {/* Live Instalment Calculator */}
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] text-slate-500">Charges</div>
                  <div className="font-mono font-bold text-slate-800">{formatPaise(emiCalculator.chargePaise)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Financed Balance</div>
                  <div className="font-mono font-bold text-[#0B1F40]">{formatPaise(emiCalculator.financedPaise)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Est. Instalment ({emiMonths}×)</div>
                  <div className="font-mono font-bold text-[#124BFF]">{formatPaise(emiCalculator.basePaise)} / mo</div>
                </div>
              </div>

              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsEmiModalOpen(false)}
                  disabled={isCreatingEmi}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingEmi}
                  className="px-4 py-2 font-bold text-white bg-[#124BFF] hover:bg-blue-600 disabled:opacity-50 rounded-lg"
                >
                  {isCreatingEmi ? "Creating..." : "Generate Plan"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}
      <ConfirmActionDialog
        open={Boolean(earlySettleTarget)}
        action="Settle"
        recordName={earlySettleTarget?.emiNumber || "EMI plan"}
        reference={earlySettleTarget?.invoiceNumber || "EMI plan"}
        consequence="This records settlement of all remaining unpaid instalments by Bank Transfer and updates the EMI ledger."
        requiresReason={false}
        busy={Boolean(earlySettleTarget && busyEmiId === earlySettleTarget.id)}
        error={bannerError || undefined}
        onCancel={() => { if (!busyEmiId) setEarlySettleTarget(null); }}
        onConfirm={async () => {
          if (!earlySettleTarget || busyEmiId) return;
          const target = earlySettleTarget;
          setBusyEmiId(target.id);
          setBannerError(null);
          try {
            await settleEmiEarly({ emiId: target.id, paymentMode: "BANK_TRANSFER" });
            setBannerSuccess(`Settled remaining instalments for ${target.emiNumber}.`);
            setEarlySettleTarget(null);
            await loadDivisionData();
          } catch (err) {
            setBannerError(err instanceof Error ? err.message : "Early settlement failed.");
          } finally {
            setBusyEmiId(null);
          }
        }}
      />
    </div>
  );
}
