"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { getBusinessDateString, addBusinessCalendarDays, timestampInBusinessRange, type AdminDateRange } from "@/lib/admin-controls/date-range";
import { processedRefunds } from "@/lib/admin-controls/refund-status";
import { getFinancialOperationalMetrics } from "./dashboard-metrics";
import { getInvoicesForExport } from "./invoices";
import { getAdvancesForExport } from "./advances";
import { getEmiPlans } from "./credit-emi";
import { getClientSpends } from "./client-spend";
import { getWorkerPayrollLedger } from "./payroll";
import { getReferralPayouts } from "./referrals";

export type AnalyticsDivision = "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";

export interface CashBankRegisterItem {
  id: string;
  date: string;
  reference: string;
  partyName: string;
  direction: "INFLOW" | "OUTFLOW";
  category: string;
  paymentMode: string;
  channel: "BANK_UPI" | "CASH" | "OTHER";
  division: string;
  amountPaise: number;
  href: string;
}

export interface CashBankWorkspaceData {
  period: AdminDateRange;
  summary: {
    totalInflowPaise: number;
    totalOutflowPaise: number;
    bankInflowPaise: number;
    bankOutflowPaise: number;
    bankNetPaise: number;
    cashInflowPaise: number;
    cashOutflowPaise: number;
    cashNetPaise: number;
    otherInflowPaise: number;
    otherOutflowPaise: number;
    combinedNetPaise: number;
  };
  methodDistribution: Array<{
    mode: string;
    label: string;
    amountPaise: number;
    percent: number;
  }>;
  collectionsByType: Array<{
    type: string;
    label: string;
    count: number;
    amountPaise: number;
  }>;
  outflowByCategory: Array<{
    category: string;
    bankPaise: number;
    cashPaise: number;
    otherPaise: number;
    totalPaise: number;
  }>;
  dailySeries: Array<{
    date: string;
    bankInflowPaise: number;
    bankOutflowPaise: number;
    cashInflowPaise: number;
    cashOutflowPaise: number;
    otherInflowPaise: number;
    otherOutflowPaise: number;
  }>;
  customerRankings: Array<{
    customerId: string;
    customerName: string;
    receiptCount: number;
    bankUpiPaise: number;
    cashPaise: number;
    otherPaise: number;
    totalPaise: number;
  }>;
  divisionComparison: {
    webDev: { inflowPaise: number; outflowPaise: number; netPaise: number };
    digitalMkt: { inflowPaise: number; outflowPaise: number; netPaise: number };
  };
  passThroughFunds: {
    clientFundedDepositsPaise: number;
    clientFundedSpentPaise: number;
    clientHeldBalancePaise: number;
    agencyFundedRecoverablePaise: number;
  };
  register: {
    items: CashBankRegisterItem[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

function classifyChannel(mode?: string): "BANK_UPI" | "CASH" | "OTHER" {
  const upper = String(mode || "").toUpperCase();
  if (upper === "CASH") return "CASH";
  if (upper === "BANK_TRANSFER" || upper === "UPI" || upper === "UPI_QR") return "BANK_UPI";
  return "OTHER";
}

function inDateRange(value: string | undefined, range: AdminDateRange): boolean {
  if (!value) return false;
  const day = value.slice(0, 10);
  return (!range.from || day >= range.from) && (!range.to || day <= range.to);
}

export async function getCashBankWorkspaceData(params: {
  division: AnalyticsDivision;
  dateRange: AdminDateRange;
  search?: string;
  direction?: "ALL" | "INFLOW" | "OUTFLOW";
  mode?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<CashBankWorkspaceData> {
  const { supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  if (!mfa.allowed) {
    throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
  }

  const [fin, webFin, digiFin, payrollEntries, referralPayouts, clientSpends, divisionCustomers] = await Promise.all([
    getFinancialOperationalMetrics(params.division, params.dateRange),
    getFinancialOperationalMetrics("WEB_DEV", params.dateRange),
    getFinancialOperationalMetrics("DIGITAL_MKT", params.dateRange),
    getWorkerPayrollLedger({ division: params.division }),
    getReferralPayouts(),
    getClientSpends(),
    params.division === "COMBINED"
      ? Promise.resolve({ data: null })
      : supabase.from("customer_business_divisions").select("customer_id").eq("division_code", params.division),
  ]);

  const divCustomerSet = divisionCustomers.data
    ? new Set(divisionCustomers.data.map((r) => String((r as { customer_id: string }).customer_id)))
    : null;

  const periodPayments = fin.sourceData.payments;
  const periodExpenses = fin.sourceData.expenses;
  const periodRefunds = processedRefunds(fin.sourceData.refunds).filter((r) =>
    timestampInBusinessRange(r.processedAt, params.dateRange)
  );
  const periodPayrollPayouts = payrollEntries.filter(
    (e) => e.entryType === "PAYOUT" && inDateRange(e.entryDate, params.dateRange)
  );
  const periodReferralPayouts = referralPayouts.filter((p) => inDateRange(p.payoutDate, params.dateRange));

  const registerItems: CashBankRegisterItem[] = [
    ...periodPayments.map((p) => ({
      id: `pay-${p.id}`,
      date: p.paymentDate.slice(0, 10),
      reference: p.paymentNumber || p.id.slice(0, 8),
      partyName: p.customerName || "Customer",
      direction: "INFLOW" as const,
      category: `Collection (${p.allocationType || "INVOICE"})`,
      paymentMode: p.paymentMode,
      channel: classifyChannel(p.paymentMode),
      division: p.businessDivision,
      amountPaise: p.amountPaise,
      href: `/admin/finance/payments?customerId=${p.customerId}`,
    })),
    ...periodRefunds
      .filter((r) => r.refundMode !== "CREDIT_NOTE")
      .map((r) => ({
        id: `ref-${r.id}`,
        date: r.processedAt.slice(0, 10),
        reference: r.refundNumber,
        partyName: r.customerName || "Customer",
        direction: "OUTFLOW" as const,
        category: "Customer Refund",
        paymentMode: r.refundMode,
        channel: classifyChannel(r.refundMode),
        division: r.businessDivision,
        amountPaise: r.refundAmountPaise,
        href: "/admin/finance/refunds",
      })),
    ...periodExpenses
      .filter((e) => e.paymentStatus !== "INCURRED_UNPAID" && e.paymentStatus !== "REVERSED" && e.paidPaise > 0)
      .map((e) => {
        const amt =
          params.division === "COMBINED" || e.businessDivision !== "SHARED"
            ? e.paidPaise
            : Math.round(
                (e.paidPaise * (params.division === "WEB_DEV" ? e.sharedWebDevPercent : e.sharedDigitalMktPercent)) / 100
              );
        return {
          id: `exp-${e.id}`,
          date: e.expenseDate.slice(0, 10),
          reference: e.expenseNumber,
          partyName: e.vendorName || "Vendor",
          direction: "OUTFLOW" as const,
          category: "Expense Settlement",
          paymentMode: e.paymentMode,
          channel: classifyChannel(e.paymentMode),
          division: e.businessDivision,
          amountPaise: amt,
          href: "/admin/finance/expenses",
        };
      }),
    ...periodPayrollPayouts.map((e) => ({
      id: `payr-${e.id}`,
      date: e.entryDate.slice(0, 10),
      reference: e.workerId.slice(0, 8),
      partyName: e.workerName || "Worker",
      direction: "OUTFLOW" as const,
      category: "Worker Payout",
      paymentMode: e.paymentMethod || "BANK_TRANSFER",
      channel: classifyChannel(e.paymentMethod),
      division: e.businessDivision || "SHARED",
      amountPaise: e.amountPaise,
      href: "/admin/finance/payroll",
    })),
    ...(params.division === "COMBINED"
      ? periodReferralPayouts.map((p) => ({
          id: `refp-${p.id}`,
          date: p.payoutDate.slice(0, 10),
          reference: p.partnerId.slice(0, 8),
          partyName: p.referenceNote || "Referral Partner",
          direction: "OUTFLOW" as const,
          category: "Referral Payout",
          paymentMode: p.paymentMode,
          channel: classifyChannel(p.paymentMode),
          division: "COMBINED",
          amountPaise: p.amountPaise,
          href: "/admin/management/referrals",
        }))
      : []),
  ].sort((a, b) => b.date.localeCompare(a.date));

  let bankInflowPaise = 0,
    bankOutflowPaise = 0,
    cashInflowPaise = 0,
    cashOutflowPaise = 0,
    otherInflowPaise = 0,
    otherOutflowPaise = 0;

  const dailyMap = new Map<
    string,
    {
      bankInflowPaise: number;
      bankOutflowPaise: number;
      cashInflowPaise: number;
      cashOutflowPaise: number;
      otherInflowPaise: number;
      otherOutflowPaise: number;
    }
  >();

  for (const item of registerItems) {
    if (item.amountPaise <= 0) continue;
    const d = dailyMap.get(item.date) || {
      bankInflowPaise: 0,
      bankOutflowPaise: 0,
      cashInflowPaise: 0,
      cashOutflowPaise: 0,
      otherInflowPaise: 0,
      otherOutflowPaise: 0,
    };
    if (item.direction === "INFLOW") {
      if (item.channel === "BANK_UPI") {
        bankInflowPaise += item.amountPaise;
        d.bankInflowPaise += item.amountPaise;
      } else if (item.channel === "CASH") {
        cashInflowPaise += item.amountPaise;
        d.cashInflowPaise += item.amountPaise;
      } else {
        otherInflowPaise += item.amountPaise;
        d.otherInflowPaise += item.amountPaise;
      }
    } else {
      if (item.channel === "BANK_UPI") {
        bankOutflowPaise += item.amountPaise;
        d.bankOutflowPaise += item.amountPaise;
      } else if (item.channel === "CASH") {
        cashOutflowPaise += item.amountPaise;
        d.cashOutflowPaise += item.amountPaise;
      } else {
        otherOutflowPaise += item.amountPaise;
        d.otherOutflowPaise += item.amountPaise;
      }
    }
    dailyMap.set(item.date, d);
  }

  const totalInflowPaise = bankInflowPaise + cashInflowPaise + otherInflowPaise;
  const totalOutflowPaise = bankOutflowPaise + cashOutflowPaise + otherOutflowPaise;

  const mb = fin.paymentMethodsBreakdown;
  const methodRows = [
    { mode: "BANK_TRANSFER", label: "Bank Transfer", amountPaise: mb.bankPaise },
    { mode: "UPI_QR", label: "UPI / QR", amountPaise: mb.upiPaise },
    { mode: "CASH", label: "Cash", amountPaise: mb.cashPaise },
    { mode: "CARD", label: "Card", amountPaise: mb.cardPaise },
    { mode: "CHEQUE", label: "Cheque", amountPaise: mb.chequePaise },
  ];
  const methodTotal = methodRows.reduce((s, r) => s + r.amountPaise, 0);
  const methodDistribution = methodRows.map((r) => ({
    ...r,
    percent: methodTotal > 0 ? Number(((r.amountPaise / methodTotal) * 100).toFixed(1)) : 0,
  }));

  const typeLabels: Record<string, string> = {
    INVOICE: "Invoice Settlement",
    ADVANCE: "Advance Receipt",
    CREDIT: "Credit Settlement",
    EMI: "EMI Instalment",
  };
  const typeMap = new Map<string, { count: number; amountPaise: number }>();
  for (const p of periodPayments) {
    const key = String(p.allocationType || "INVOICE").toUpperCase();
    const cur = typeMap.get(key) || { count: 0, amountPaise: 0 };
    cur.count += 1;
    cur.amountPaise += p.amountPaise;
    typeMap.set(key, cur);
  }
  const collectionsByType = [...typeMap.entries()]
    .map(([type, v]) => ({ type, label: typeLabels[type] || type, ...v }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const custMap = new Map<
    string,
    { customerId: string; customerName: string; receiptCount: number; bankUpiPaise: number; cashPaise: number; otherPaise: number; totalPaise: number }
  >();
  for (const p of periodPayments) {
    const cur = custMap.get(p.customerId) || {
      customerId: p.customerId,
      customerName: p.customerName || "Customer",
      receiptCount: 0,
      bankUpiPaise: 0,
      cashPaise: 0,
      otherPaise: 0,
      totalPaise: 0,
    };
    cur.receiptCount += 1;
    const ch = classifyChannel(p.paymentMode);
    if (ch === "BANK_UPI") cur.bankUpiPaise += p.amountPaise;
    else if (ch === "CASH") cur.cashPaise += p.amountPaise;
    else cur.otherPaise += p.amountPaise;
    cur.totalPaise += p.amountPaise;
    custMap.set(p.customerId, cur);
  }
  const customerRankings = [...custMap.values()].sort((a, b) => b.totalPaise - a.totalPaise).slice(0, 12);

  // Pass-through client funds separation
  const scopedSpends = clientSpends.filter(
    (s) => (!divCustomerSet || (s.customerId && divCustomerSet.has(s.customerId))) && (!params.dateRange.from && !params.dateRange.to ? true : inDateRange(s.spendDate, params.dateRange))
  );
  const clientFunded = scopedSpends.filter((s) => s.fundingType === "CLIENT_FUNDED" || s.fundingType === "PASS_THROUGH_FUND");
  const agencyFunded = scopedSpends.filter((s) => s.fundingType === "RECOVERABLE_POST_PAY" || s.fundingType === "AGENCY_POSTPAY_RECOVERABLE");
  const clientFundedDepositsPaise = clientFunded.reduce((s, x) => s + (x.budgetDepositedPaise || 0), 0);
  const clientFundedSpentPaise = clientFunded.reduce((s, x) => s + (x.amountPaise || 0), 0);
  const agencyFundedRecoverablePaise = agencyFunded.reduce((s, x) => s + Math.max(0, (x.amountPaise || 0) - (x.recoveredPaise || 0)), 0);

  // Bounded paginated register filtering
  const q = (params.search || "").trim().toLowerCase();
  const filtered = registerItems.filter((item) => {
    if (params.direction && params.direction !== "ALL" && item.direction !== params.direction) return false;
    if (params.mode && params.mode !== "ALL" && item.paymentMode.toUpperCase() !== params.mode.toUpperCase()) return false;
    if (params.category && params.category !== "ALL" && item.category !== params.category) return false;
    if (q && !`${item.reference} ${item.partyName} ${item.category} ${item.paymentMode}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const pageSize = Math.min(50, Math.max(5, params.pageSize || 15));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, params.page || 1));
  const start = (page - 1) * pageSize;

  return {
    period: params.dateRange,
    summary: {
      totalInflowPaise,
      totalOutflowPaise,
      bankInflowPaise,
      bankOutflowPaise,
      bankNetPaise: bankInflowPaise - bankOutflowPaise,
      cashInflowPaise,
      cashOutflowPaise,
      cashNetPaise: cashInflowPaise - cashOutflowPaise,
      otherInflowPaise,
      otherOutflowPaise,
      combinedNetPaise: totalInflowPaise - totalOutflowPaise,
    },
    methodDistribution,
    collectionsByType,
    outflowByCategory: (() => {
      const catMap = new Map<string, { bankPaise: number; cashPaise: number; otherPaise: number; totalPaise: number }>();
      for (const item of registerItems) {
        if (item.direction !== "OUTFLOW" || item.amountPaise <= 0) continue;
        const cur = catMap.get(item.category) || { bankPaise: 0, cashPaise: 0, otherPaise: 0, totalPaise: 0 };
        if (item.channel === "BANK_UPI") cur.bankPaise += item.amountPaise;
        else if (item.channel === "CASH") cur.cashPaise += item.amountPaise;
        else cur.otherPaise += item.amountPaise;
        cur.totalPaise += item.amountPaise;
        catMap.set(item.category, cur);
      }
      return [...catMap.entries()].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.totalPaise - a.totalPaise);
    })(),
    dailySeries: [...dailyMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, ...v })),
    customerRankings,
    divisionComparison: {
      webDev: {
        inflowPaise: webFin.actualGrossCollectionsPaise,
        outflowPaise: webFin.actualOutflowsPaise,
        netPaise: webFin.combinedNetMovementPaise,
      },
      digitalMkt: {
        inflowPaise: digiFin.actualGrossCollectionsPaise,
        outflowPaise: digiFin.actualOutflowsPaise,
        netPaise: digiFin.combinedNetMovementPaise,
      },
    },
    passThroughFunds: {
      clientFundedDepositsPaise,
      clientFundedSpentPaise,
      clientHeldBalancePaise: clientFundedDepositsPaise - clientFundedSpentPaise,
      agencyFundedRecoverablePaise,
    },
    register: {
      items: filtered.slice(start, start + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
      totalPages,
    },
  };
}

export interface ReceivablesRegisterItem {
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  division: string;
  invoiceType: string;
  issueDate: string;
  dueDate: string;
  daysOverdue: number;
  bucketKey: string;
  totalPaise: number;
  paidPaise: number;
  balancePaise: number;
  status: string;
}

export interface ReceivablesWorkspaceData {
  asOfDate: string;
  summary: {
    totalOutstandingPaise: number;
    openInvoiceCount: number;
    customerCount: number;
    notYetDuePaise: number;
    dueTodayPaise: number;
    overduePaise: number;
    missingDueDatePaise: number;
    expectedNext7DaysPaise: number;
    expectedNext30DaysPaise: number;
    expectedNext90DaysPaise: number;
  };
  ageingBuckets: Array<{
    key: string;
    label: string;
    count: number;
    amountPaise: number;
    percent: number;
  }>;
  byInvoiceType: Array<{
    type: string;
    label: string;
    count: number;
    amountPaise: number;
  }>;
  divisionComparison: {
    webDev: { totalPaise: number; overduePaise: number; notDuePaise: number; count: number };
    digitalMkt: { totalPaise: number; overduePaise: number; notDuePaise: number; count: number };
  };
  advanceSummary: {
    activeCount: number;
    totalOrderValuePaise: number;
    receivedPaise: number;
    remainingPaise: number;
    nextDueDate: string | null;
  };
  emiSummary: {
    activeCount: number;
    principalPaise: number;
    collectedInstalmentsPaise: number;
    upcomingUnbilledPaise: number;
    overdueUnbilledPaise: number;
  };
  customerPriorities: Array<{
    customerId: string;
    customerName: string;
    openInvoices: number;
    overduePaise: number;
    notDuePaise: number;
    totalOutstandingPaise: number;
    nextDueDate: string | null;
  }>;
  followUpPriorities: ReceivablesRegisterItem[];
  register: {
    items: ReceivablesRegisterItem[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

function validIsoDate(value?: string): string | null {
  if (!value) return null;
  const d = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}

export async function getReceivablesWorkspaceData(params: {
  division: AnalyticsDivision;
  search?: string;
  bucket?: string;
  page?: number;
  pageSize?: number;
}): Promise<ReceivablesWorkspaceData> {
  await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  if (!mfa.allowed) {
    throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
  }

  const today = getBusinessDateString();
  const todayUtcMs = Date.parse(`${today}T00:00:00Z`);
  const day7 = addBusinessCalendarDays(today, 7);
  const day30 = addBusinessCalendarDays(today, 30);
  const day90 = addBusinessCalendarDays(today, 90);

  const [allInvoices, webInvoices, digiInvoices, advances, emiPlans] = await Promise.all([
    getInvoicesForExport({ division: params.division, status: "ALL" }),
    getInvoicesForExport({ division: "WEB_DEV", status: "ALL" }),
    getInvoicesForExport({ division: "DIGITAL_MKT", status: "ALL" }),
    getAdvancesForExport({ division: params.division }),
    getEmiPlans(params.division),
  ]);

  const filterOpen = (list: typeof allInvoices) =>
    list.filter((i) => !["DRAFT", "CANCELLED", "PAID", "REFUNDED"].includes(i.status) && i.balancePaise > 0);

  const openInvoices = filterOpen(allInvoices);

  let notYetDuePaise = 0,
    dueTodayPaise = 0,
    overduePaise = 0,
    missingDueDatePaise = 0,
    expectedNext7DaysPaise = 0,
    expectedNext30DaysPaise = 0,
    expectedNext90DaysPaise = 0;

  const bucketMeta = [
    { key: "NOT_DUE", label: "Not yet due" },
    { key: "DUE_TODAY", label: "Due today" },
    { key: "OVERDUE_1_30", label: "1–30 days overdue" },
    { key: "OVERDUE_31_60", label: "31–60 days overdue" },
    { key: "OVERDUE_61_90", label: "61–90 days overdue" },
    { key: "OVERDUE_90_PLUS", label: "90+ days overdue" },
    { key: "MISSING_DUE_DATE", label: "Missing due date" },
  ];
  const bucketCounts = new Map<string, { count: number; amountPaise: number }>();
  const typeMap = new Map<string, { count: number; amountPaise: number }>();
  const custMap = new Map<
    string,
    {
      customerId: string;
      customerName: string;
      openInvoices: number;
      overduePaise: number;
      notDuePaise: number;
      totalOutstandingPaise: number;
      nextDueDate: string | null;
    }
  >();

  const registerItems: ReceivablesRegisterItem[] = [];

  for (const inv of openInvoices) {
    const due = validIsoDate(inv.dueDate);
    let daysOverdue = 0;
    let bucketKey = "MISSING_DUE_DATE";

    if (!due) {
      missingDueDatePaise += inv.balancePaise;
    } else if (due > today) {
      notYetDuePaise += inv.balancePaise;
      bucketKey = "NOT_DUE";
      if (due <= day7) expectedNext7DaysPaise += inv.balancePaise;
      if (due <= day30) expectedNext30DaysPaise += inv.balancePaise;
      if (due <= day90) expectedNext90DaysPaise += inv.balancePaise;
    } else if (due === today) {
      dueTodayPaise += inv.balancePaise;
      bucketKey = "DUE_TODAY";
      expectedNext7DaysPaise += inv.balancePaise;
      expectedNext30DaysPaise += inv.balancePaise;
      expectedNext90DaysPaise += inv.balancePaise;
    } else {
      overduePaise += inv.balancePaise;
      const dueUtcMs = Date.parse(`${due}T00:00:00Z`);
      daysOverdue = Math.max(1, Math.floor((todayUtcMs - dueUtcMs) / 86400000));
      if (daysOverdue <= 30) bucketKey = "OVERDUE_1_30";
      else if (daysOverdue <= 60) bucketKey = "OVERDUE_31_60";
      else if (daysOverdue <= 90) bucketKey = "OVERDUE_61_90";
      else bucketKey = "OVERDUE_90_PLUS";
    }

    const b = bucketCounts.get(bucketKey) || { count: 0, amountPaise: 0 };
    b.count += 1;
    b.amountPaise += inv.balancePaise;
    bucketCounts.set(bucketKey, b);

    const tKey = String(inv.invoiceType || "STANDARD").toUpperCase();
    const t = typeMap.get(tKey) || { count: 0, amountPaise: 0 };
    t.count += 1;
    t.amountPaise += inv.balancePaise;
    typeMap.set(tKey, t);

    const c = custMap.get(inv.customerId) || {
      customerId: inv.customerId,
      customerName: inv.customerName || "Customer",
      openInvoices: 0,
      overduePaise: 0,
      notDuePaise: 0,
      totalOutstandingPaise: 0,
      nextDueDate: null,
    };
    c.openInvoices += 1;
    c.totalOutstandingPaise += inv.balancePaise;
    if (due && due < today) c.overduePaise += inv.balancePaise;
    else c.notDuePaise += inv.balancePaise;
    if (due && due >= today && (!c.nextDueDate || due < c.nextDueDate)) c.nextDueDate = due;
    custMap.set(inv.customerId, c);

    registerItems.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName: inv.customerName || "Customer",
      division: inv.businessDivision,
      invoiceType: tKey,
      issueDate: inv.issueDate.slice(0, 10),
      dueDate: due || "Missing",
      daysOverdue,
      bucketKey,
      totalPaise: inv.totalPaise,
      paidPaise: inv.paidPaise,
      balancePaise: inv.balancePaise,
      status: inv.status,
    });
  }

  const totalOutstandingPaise = notYetDuePaise + dueTodayPaise + overduePaise + missingDueDatePaise;

  const summarizeDivision = (list: typeof allInvoices) => {
    const open = filterOpen(list);
    let totalPaise = 0,
      overdue = 0,
      notDue = 0;
    for (const inv of open) {
      totalPaise += inv.balancePaise;
      const due = validIsoDate(inv.dueDate);
      if (due && due < today) overdue += inv.balancePaise;
      else notDue += inv.balancePaise;
    }
    return { totalPaise, overduePaise: overdue, notDuePaise: notDue, count: open.length };
  };

  // Advances & EMI schedule summaries (informational — invoice-linked schedules are NOT summed into open invoice total)
  const activeAdvances = advances.filter((a) => a.status !== "CANCELLED" && a.balancePaise > 0);
  const nextAdvDue = activeAdvances
    .flatMap((a) => a.instalments.filter((i) => i.status !== "PAID").map((i) => i.dueDate))
    .sort()[0] || null;

  const activeEmis = emiPlans.filter((p) => p.status === "ACTIVE");
  const allEmiInst = activeEmis.flatMap((p) => p.instalments);
  const unbilledInst = allEmiInst.filter((i) => i.status !== "PAID");

  const followUpPriorities = [...registerItems]
    .filter((i) => i.bucketKey !== "NOT_DUE" && i.bucketKey !== "MISSING_DUE_DATE")
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.balancePaise - a.balancePaise)
    .slice(0, 10);

  const q = (params.search || "").trim().toLowerCase();
  const filtered = registerItems
    .filter((item) => {
      if (params.bucket && params.bucket !== "ALL" && item.bucketKey !== params.bucket) return false;
      if (q && !`${item.invoiceNumber} ${item.customerName} ${item.invoiceType}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.balancePaise - a.balancePaise);

  const pageSize = Math.min(50, Math.max(5, params.pageSize || 15));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, params.page || 1));
  const start = (page - 1) * pageSize;

  return {
    asOfDate: today,
    summary: {
      totalOutstandingPaise,
      openInvoiceCount: openInvoices.length,
      customerCount: custMap.size,
      notYetDuePaise,
      dueTodayPaise,
      overduePaise,
      missingDueDatePaise,
      expectedNext7DaysPaise,
      expectedNext30DaysPaise,
      expectedNext90DaysPaise,
    },
    ageingBuckets: bucketMeta.map((m) => {
      const b = bucketCounts.get(m.key) || { count: 0, amountPaise: 0 };
      return {
        key: m.key,
        label: m.label,
        count: b.count,
        amountPaise: b.amountPaise,
        percent: totalOutstandingPaise > 0 ? Number(((b.amountPaise / totalOutstandingPaise) * 100).toFixed(1)) : 0,
      };
    }),
    byInvoiceType: [...typeMap.entries()]
      .map(([type, v]) => ({
        type,
        label: type === "CREDIT" ? "Credit Invoice" : type === "EMI" ? "EMI Instalment" : type === "ADVANCE" ? "Advance Invoice" : "Standard Invoice",
        ...v,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise),
    divisionComparison: {
      webDev: summarizeDivision(webInvoices),
      digitalMkt: summarizeDivision(digiInvoices),
    },
    advanceSummary: {
      activeCount: activeAdvances.length,
      totalOrderValuePaise: activeAdvances.reduce((s, a) => s + a.totalOrderValuePaise, 0),
      receivedPaise: activeAdvances.reduce((s, a) => s + a.receivedPaise, 0),
      remainingPaise: activeAdvances.reduce((s, a) => s + a.balancePaise, 0),
      nextDueDate: nextAdvDue,
    },
    emiSummary: {
      activeCount: activeEmis.length,
      principalPaise: activeEmis.reduce((s, p) => s + p.totalPrincipalPaise, 0),
      collectedInstalmentsPaise: allEmiInst.filter((i) => i.status === "PAID").reduce((s, i) => s + i.amountPaise, 0),
      upcomingUnbilledPaise: unbilledInst.filter((i) => i.dueDate >= today).reduce((s, i) => s + i.amountPaise, 0),
      overdueUnbilledPaise: unbilledInst.filter((i) => i.dueDate < today).reduce((s, i) => s + i.amountPaise, 0),
    },
    customerPriorities: [...custMap.values()].sort((a, b) => b.totalOutstandingPaise - a.totalOutstandingPaise),
    followUpPriorities,
    register: {
      items: filtered.slice(start, start + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
      totalPages,
    },
  };
}
