"use server";

import { getCustomers } from "./customers";
import { getProjects } from "./projects";
import { getWorkers } from "./workers";
import { getInvoices } from "./invoices";
import { getInvoicesForExport } from "./invoices";
import { getPaymentsForExport } from "./payments";
import { getPayments } from "./payments";
import { getExpensesForExport } from "./expenses";
import { getExpenses } from "./expenses";
import { getRefundsForExport } from "./refunds";
import { getRefunds } from "./refunds";
import { getInquiryPage } from "./inquiries";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { getCreditAgingReport } from "./credit-emi";
import { getWorkerPayrollLedger, getWorkerPayrollSummaries } from "./payroll";
import { getReferralCommissionEvents, getReferralPayouts } from "./referrals";
import { formatPaise } from "@/types/admin";
import { reconcileFinancialMovements } from "./financial-movements";
import { aggregateFinancialCostBreakdown } from "@/lib/admin-controls/financial-cost-breakdown";
import { timestampInBusinessRange, type AdminDateRange } from "@/lib/admin-controls/date-range";
import { processedRefunds } from "@/lib/admin-controls/refund-status";

function inDateRange(value: string | undefined, range: AdminDateRange): boolean {
  if (!value) return false;
  const day = value.slice(0, 10);
  return (!range.from || day >= range.from) && (!range.to || day <= range.to);
}

export interface MasterDataMetrics {
  totalCustomers: number;
  activeCustomers: number;
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  activeWorkers: number;
  totalAgreedValuePaise: number;
  formattedAgreedValue: string;
  webDevProjectsCount: number;
  digitalMktProjectsCount: number;
  upcomingMilestones: Array<{
    id: string;
    projectCode: string;
    projectName: string;
    title: string;
    targetDate: string;
    status: string;
  }>;
  sourceData: {
    projects: Awaited<ReturnType<typeof getProjects>>;
    workers: Awaited<ReturnType<typeof getWorkers>>;
  };
}

export interface FinancialOperationalMetrics {
  totalInvoicedPaise: number;
  totalCollectedPaise: number;
  totalOutstandingPaise: number;
  totalExpensesPaise: number;
  totalPayrollAccruedPaise: number;
  totalPayrollPaidPaise: number;
  outstandingWorkerLiabilityPaise: number;
  totalReferralAccruedPaise: number;
  totalRefundsPaise: number;
  netProfitPaise: number;
  recognizedRevenuePaise: number;
  actualGrossCollectionsPaise: number;
  netCustomerCollectionsPaise: number;
  actualOutflowsPaise: number;
  bankNetMovementPaise: number;
  cashNetMovementPaise: number;
  combinedNetMovementPaise: number;
  bankInflowPaise: number;
  cashInflowPaise: number;
  bankOutflowPaise: number;
  cashOutflowPaise: number;
  overdueInvoicesCount: number;
  paymentMethodsBreakdown: {
    upiPaise: number;
    bankPaise: number;
    cashPaise: number;
    cardPaise: number;
    chequePaise: number;
  };
  sourceData: {
    invoices: Awaited<ReturnType<typeof getInvoices>>;
    outstandingInvoices: Awaited<ReturnType<typeof getInvoices>>;
    payments: Awaited<ReturnType<typeof getPayments>>;
    expenses: Awaited<ReturnType<typeof getExpenses>>;
    refunds: Awaited<ReturnType<typeof getRefunds>>;
    costActivity: Array<{ activityDate: string; amountPaise: number }>;
  };
}

export async function getFinancialOperationalMetrics(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED",
  dateRange: AdminDateRange = {}
): Promise<FinancialOperationalMetrics> {
  const invoicePeriodPromise = getInvoicesForExport({ division, status: "ALL", dateFrom: dateRange.from, dateTo: dateRange.to });
  const outstandingInvoicesPromise = dateRange.from || dateRange.to
    ? getInvoicesForExport({ division, status: "ALL" })
    : invoicePeriodPromise;
  const payrollLedgerPromise = getWorkerPayrollLedger({ division, includeRelations: false });
  const payrollSummariesPromise = getWorkerPayrollSummaries(division, payrollLedgerPromise);
  const [invoices, outstandingInvoices, payments, expenses, refunds, payrollEntries, payrollSummaries, referralCommissions, referralPayouts] =
    await Promise.all([
      invoicePeriodPromise,
      outstandingInvoicesPromise,
      getPaymentsForExport({ division, dateFrom: dateRange.from, dateTo: dateRange.to }),
      getExpensesForExport({ division, dateFrom: dateRange.from, dateTo: dateRange.to }),
      getRefundsForExport({ division, dateFrom: dateRange.from, dateTo: dateRange.to }),
      payrollLedgerPromise,
      payrollSummariesPromise,
      getReferralCommissionEvents({ dateFrom: dateRange.from, dateTo: dateRange.to }),
      getReferralPayouts(),
    ]);

  const periodPayments = payments;
  const periodExpenses = expenses;
  const periodRefunds = processedRefunds(refunds).filter((refund) => timestampInBusinessRange(refund.processedAt, dateRange));
  const periodPayrollEntries = payrollEntries.filter((entry) => inDateRange(entry.entryDate, dateRange));
  const periodReferralPayouts = referralPayouts.filter((payout) => inDateRange(payout.payoutDate, dateRange));

  const periodInvoices = invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
  const activeInvoices = outstandingInvoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
  const totalInvoicedPaise = periodInvoices.reduce((sum, i) => sum + i.totalPaise, 0);
  const totalCollectedPaise = periodPayments.reduce((sum, p) => sum + p.amountPaise, 0);
  const totalOutstandingPaise = activeInvoices.reduce((sum, i) => sum + i.balancePaise, 0);

  // Reconcile shared expenses by configured division percentages without double counting
  const totalExpensesPaise = periodExpenses
    .filter((e) => e.paymentStatus !== "REVERSED")
    .reduce((sum, e) => {
      if (division === "COMBINED" || e.businessDivision !== "SHARED") {
        return sum + e.amountPaise;
      }
      const pct = division === "WEB_DEV" ? e.sharedWebDevPercent : e.sharedDigitalMktPercent;
      return sum + Math.round((e.amountPaise * pct) / 100);
    }, 0);

  // Payroll accruals (never double-counted with payouts)
  const totalPayrollAccruedPaise = periodPayrollEntries
    .filter((e) =>
      ["SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADJUSTMENT"].includes(
        e.entryType
      )
    )
    .reduce((s, e) => s + e.amountPaise, 0);
  const totalPayrollPaidPaise = periodPayrollEntries
    .filter((e) => e.entryType === "PAYOUT")
    .reduce((s, e) => s + e.amountPaise, 0);
  const outstandingWorkerLiabilityPaise = payrollSummaries.reduce(
    (s, w) => s + w.outstandingLiabilityPaise,
    0
  );

  const periodReferralCommissions = division === "COMBINED" ? referralCommissions : [];
  const totalReferralAccruedPaise = periodReferralCommissions.reduce(
    (sum, commission) => sum + (commission.eventType === "REVERSAL_ADJUSTMENT" ? -commission.amountPaise : commission.amountPaise),
    0
  );

  const totalRefundsPaise = periodRefunds.reduce((sum, r) => sum + r.refundAmountPaise, 0);

  const movementTotals = reconcileFinancialMovements([
    ...periodPayments.map((p) => ({ sourceId: p.id, direction: "INFLOW" as const, amountPaise: p.amountPaise, paymentMethod: p.paymentMode, date: p.paymentDate, businessDivision: p.businessDivision, transactionType: p.allocationType, customerId: p.customerId })),
    ...periodRefunds.filter((r) => r.refundMode !== "CREDIT_NOTE").map((r) => ({ sourceId: r.id, direction: "OUTFLOW" as const, amountPaise: r.refundAmountPaise, paymentMethod: r.refundMode, date: r.processedAt, businessDivision: r.businessDivision, transactionType: "CUSTOMER_REFUND", customerId: r.customerId })),
    ...periodExpenses.filter((e) => e.paymentStatus !== "INCURRED_UNPAID" && e.paymentStatus !== "REVERSED" && e.paidPaise > 0).map((e) => ({ sourceId: e.id, direction: "OUTFLOW" as const, amountPaise: e.paidPaise, paymentMethod: e.paymentMode, date: e.expenseDate, businessDivision: e.businessDivision, transactionType: "EXPENSE_SETTLEMENT", customerId: e.customerId })),
    ...periodPayrollEntries.filter((e) => e.entryType === "PAYOUT" && e.paymentMethod).map((e) => ({ sourceId: e.id, direction: "OUTFLOW" as const, amountPaise: e.amountPaise, paymentMethod: e.paymentMethod, date: e.entryDate, businessDivision: e.businessDivision, transactionType: "SALARY_PAYOUT" })),
    ...periodReferralPayouts.map((p) => ({ sourceId: p.id, direction: "OUTFLOW" as const, amountPaise: p.amountPaise, paymentMethod: p.paymentMode, date: p.payoutDate, transactionType: "REFERRAL_PAYOUT" })),
  ]);
  const actualOutflowsPaise = movementTotals.bankOutflowPaise + movementTotals.cashOutflowPaise + movementTotals.historicalOtherOutflowPaise;

  // Operational contribution uses invoice-basis revenue and accrued costs. Collections and
  // actual movement remain separate so a receipt or payout is never counted as revenue/cost twice.
  const netProfitPaise =
    totalInvoicedPaise - (totalExpensesPaise + totalPayrollAccruedPaise + totalReferralAccruedPaise);

  const overdueInvoicesCount = activeInvoices.filter((i) => i.status === "OVERDUE").length;

  const paymentMethodsBreakdown = {
    upiPaise: periodPayments.filter((p) => p.paymentMode === "UPI_QR" || p.paymentMode === "UPI").reduce((s, p) => s + p.amountPaise, 0),
    bankPaise: periodPayments.filter((p) => p.paymentMode === "BANK_TRANSFER").reduce((s, p) => s + p.amountPaise, 0),
    cashPaise: periodPayments.filter((p) => p.paymentMode === "CASH").reduce((s, p) => s + p.amountPaise, 0),
    cardPaise: periodPayments.filter((p) => p.paymentMode === "CARD").reduce((s, p) => s + p.amountPaise, 0),
    chequePaise: periodPayments.filter((p) => p.paymentMode === "CHEQUE").reduce((s, p) => s + p.amountPaise, 0),
  };

  return {
    totalInvoicedPaise,
    totalCollectedPaise,
    totalOutstandingPaise,
    totalExpensesPaise,
    totalPayrollAccruedPaise,
    totalPayrollPaidPaise,
    outstandingWorkerLiabilityPaise,
    totalReferralAccruedPaise,
    totalRefundsPaise,
    netProfitPaise,
    recognizedRevenuePaise: totalInvoicedPaise,
    actualGrossCollectionsPaise: totalCollectedPaise,
    netCustomerCollectionsPaise: totalCollectedPaise - totalRefundsPaise,
    actualOutflowsPaise,
    bankNetMovementPaise: movementTotals.bankNetMovementPaise,
    cashNetMovementPaise: movementTotals.cashNetMovementPaise,
    combinedNetMovementPaise: movementTotals.combinedNetMovementPaise,
    bankInflowPaise: movementTotals.bankInflowPaise,
    cashInflowPaise: movementTotals.cashInflowPaise,
    bankOutflowPaise: movementTotals.bankOutflowPaise,
    cashOutflowPaise: movementTotals.cashOutflowPaise,
    overdueInvoicesCount,
    paymentMethodsBreakdown,
    sourceData: {
      invoices,
      outstandingInvoices,
      payments,
      expenses,
      refunds,
      costActivity: [
        ...periodExpenses.filter((expense) => expense.paymentStatus !== "REVERSED").map((expense) => ({
          activityDate: expense.expenseDate,
          amountPaise: division === "COMBINED" || expense.businessDivision !== "SHARED"
            ? expense.amountPaise
            : Math.round(expense.amountPaise * (division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent) / 100),
        })),
        ...periodPayrollEntries.filter((entry) => ["SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADJUSTMENT"].includes(entry.entryType)).map((entry) => ({ activityDate: entry.entryDate, amountPaise: entry.amountPaise })),
        ...periodReferralCommissions.map((commission) => ({ activityDate: commission.eventDate, amountPaise: commission.eventType === "REVERSAL_ADJUSTMENT" ? -commission.amountPaise : commission.amountPaise })),
      ],
    },
  };
}

export async function getMasterDataOperationalMetrics(division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED"): Promise<MasterDataMetrics> {
  const [customersRes, allProjects, allWorkers] = await Promise.all([
    getCustomers({ division, status: "ALL", limit: 100 }),
    getProjects({ division, status: "ALL" }),
    getWorkers({ division, status: "ALL" }),
  ]);

  const customers = customersRes.customers;
  const activeCustomers = customers.filter((c) => c.status === "ACTIVE").length;

  // Status checks matching ProjectEntity["status"]
  const activeProjects = allProjects.filter((p) => p.status === "IN_PROGRESS" || p.status === "PLANNED").length;
  const completedProjects = allProjects.filter((p) => p.status === "COMPLETED").length;
  const activeWorkers = allWorkers.filter((w) => w.status === "ACTIVE").length;

  const totalAgreedValuePaise = allProjects.reduce((sum, p) => sum + p.agreedValuePaise, 0);

  const webDevProjectsCount = allProjects.filter((p) => p.businessDivision === "WEB_DEV").length;
  const digitalMktProjectsCount = allProjects.filter((p) => p.businessDivision === "DIGITAL_MKT").length;

  const upcomingMilestones: MasterDataMetrics["upcomingMilestones"] = [];
  allProjects.forEach((p) => {
    (p.milestones || []).forEach((m) => {
      if (m.status !== "COMPLETED") {
        upcomingMilestones.push({
          id: m.id,
          projectCode: p.code,
          projectName: p.name,
          title: m.title,
          targetDate: m.targetDate,
          status: m.status,
        });
      }
    });
  });

  upcomingMilestones.sort((a, b) => a.targetDate.localeCompare(b.targetDate));

  return {
    totalCustomers: customers.length,
    activeCustomers,
    totalProjects: allProjects.length,
    activeProjects,
    completedProjects,
    activeWorkers,
    totalAgreedValuePaise,
    formattedAgreedValue: formatPaise(totalAgreedValuePaise),
    webDevProjectsCount,
    digitalMktProjectsCount,
    upcomingMilestones: upcomingMilestones.slice(0, 5),
    sourceData: { projects: allProjects, workers: allWorkers },
  };
}

export async function getDashboardOverviewData(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED",
  dateRange: AdminDateRange = {}
) {
  const startedAt = performance.now();
  const [financial, projects, inquiryPage] = await Promise.all([
    getFinancialOperationalMetrics(division, dateRange),
    getDashboardProjectStatus(division),
    getInquiryPage({ page: 1, limit: 3 }),
  ]);

  const { sourceData, ...financialMetrics } = financial;
  const { invoices, payments, expenses, refunds } = sourceData;
  const now = new Date();
  const monthBuckets = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
    return { key, month: month.toLocaleDateString("en-IN", { month: "short" }), year: month.getFullYear(), monthIndex: month.getMonth(), revenue: 0, expense: 0 };
  });
  const buckets = new Map(monthBuckets.map((bucket) => [bucket.key, bucket]));
  for (const invoice of invoices) {
    const bucket = buckets.get(invoice.issueDate.slice(0, 7));
    if (bucket && invoice.status !== "CANCELLED") bucket.revenue += invoice.totalPaise;
  }
  for (const expense of expenses) {
    const bucket = buckets.get(expense.expenseDate.slice(0, 7));
    if (bucket && expense.paymentStatus !== "REVERSED") bucket.expense += expense.amountPaise;
  }

  const result = {
    financialMetrics,
    projects,
    incomeExpenditure: monthBuckets.map(({ month, year, monthIndex, revenue, expense }) => ({ month, year, monthIndex, revenue, expense })),
    recentTransactions: payments.slice(0, 10).map(({ id, customerName, paymentMode, paymentDate, amountPaise }) => ({ id, customerName, paymentMode, paymentDate, amountPaise })),
    recentExpenses: expenses.filter((expense) => expense.paidPaise > 0).slice(0, 2).map(({ id, vendorName, paymentMode, expenseDate, paidPaise }) => ({ id, vendorName, paymentMode, expenseDate, paidPaise })),
    recentRefunds: refunds.filter((refund) => refund.status === "PROCESSED" && refund.refundMode !== "CREDIT_NOTE").slice(0, 1).map(({ id, customerName, refundMode, processedAt, refundAmountPaise }) => ({ id, customerName, refundMode, processedAt, refundAmountPaise })),
    recentInquiries: inquiryPage.inquiries.map(({ id, name, email, services, status, createdAt }) => ({ id, name, email, services, status, createdAt })),
  };

  if (process.env.PERF_DIAGNOSTICS === "1") {
    const responseBytes = new TextEncoder().encode(JSON.stringify(result)).byteLength;
    console.info("[perf:dashboard]", JSON.stringify({
      stage: "overview",
      durationMs: Math.round(performance.now() - startedAt),
      sourceRowsLoaded: invoices.length + payments.length + expenses.length + refunds.length,
      renderedRowsReturned: result.recentTransactions.length + result.recentExpenses.length + result.recentRefunds.length + result.recentInquiries.length + projects.length,
      responseBytes,
      division,
      dateFiltered: Boolean(dateRange.from || dateRange.to),
    }));
  }

  return result;
}

async function getDashboardProjectStatus(division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") {
  const { supabase } = await requireAdminSession();
  let projectQuery = supabase.from("projects").select("id, status").order("created_at", { ascending: false });
  if (division !== "COMBINED") projectQuery = projectQuery.eq("business_division", division);
  const { data: projectRows, error: projectError } = await projectQuery;
  if (projectError) throw new Error("Failed to load dashboard project status.");

  const ids = (projectRows || []).map((project) => String(project.id));
  const { data: milestones, error: milestoneError } = ids.length
    ? await supabase.from("project_milestones").select("project_id, target_date, status").in("project_id", ids)
    : { data: [], error: null };
  if (milestoneError) throw new Error("Failed to load dashboard project milestones.");

  const milestonesByProject = new Map<string, Array<{ id: string; targetDate: string; status: string }>>();
  for (const milestone of milestones || []) {
    const projectId = String(milestone.project_id);
    const list = milestonesByProject.get(projectId) || [];
    list.push({ id: projectId, targetDate: String(milestone.target_date), status: String(milestone.status) });
    milestonesByProject.set(projectId, list);
  }
  return (projectRows || []).map((project) => ({
    id: String(project.id),
    status: String(project.status),
    milestones: (milestonesByProject.get(String(project.id)) || []).map(({ targetDate, status }) => ({ targetDate, status })),
  }));
}

export async function getFinancialReportsData(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED",
  dateRange: AdminDateRange = {}
) {
  const [financial, webDev, digitalMkt] = await Promise.all([
    getFinancialOperationalMetrics(division, dateRange),
    getFinancialOperationalMetrics("WEB_DEV", dateRange),
    getFinancialOperationalMetrics("DIGITAL_MKT", dateRange),
  ]);

  // Keep raw source records on the server. Returning them through a server action
  // unnecessarily inflates the RSC payload and exposes fields the analytics page
  // does not need. Aging still uses the authoritative invoice set loaded above.
  const aging = await getCreditAgingReport(division, financial.sourceData.outstandingInvoices);
  const withoutSourceData = (value: FinancialOperationalMetrics) => {
    const { sourceData, ...summary } = value;
    void sourceData;
    return summary;
  };

  return {
    financial: withoutSourceData(financial),
    aging,
    invoiceCount: financial.sourceData.invoices.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED").length,
    averageInvoiceValuePaise: (() => {
      const issued = financial.sourceData.invoices.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED");
      return issued.length ? Math.round(issued.reduce((sum, invoice) => sum + invoice.totalPaise, 0) / issued.length) : 0;
    })(),
    activity: (() => {
      const daily = new Map<string, { invoiceValuePaise: number; costsPaise: number; collectionsPaise: number }>();
      const get = (date: string) => {
        const key = date.slice(0, 10);
        const current = daily.get(key) || { invoiceValuePaise: 0, costsPaise: 0, collectionsPaise: 0 };
        daily.set(key, current);
        return current;
      };
      financial.sourceData.invoices.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED").forEach((invoice) => { get(invoice.issueDate).invoiceValuePaise += invoice.totalPaise; });
      financial.sourceData.costActivity.forEach((cost) => { get(cost.activityDate).costsPaise += cost.amountPaise; });
      financial.sourceData.payments.forEach((payment) => { get(payment.paymentDate).collectionsPaise += payment.amountPaise; });
      return [...daily.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([date, totals]) => ({ date, ...totals }));
    })(),
    divisionComparison: {
      webDev: withoutSourceData(webDev),
      digitalMkt: withoutSourceData(digitalMkt),
    },
    expenseBreakdown: aggregateFinancialCostBreakdown(
      financial.sourceData.expenses,
      division,
      financial.totalPayrollAccruedPaise,
      financial.totalReferralAccruedPaise,
    ),
    receivables: (() => {
      const invoices = financial.sourceData.outstandingInvoices.filter((invoice) => !["DRAFT", "CANCELLED", "PAID", "REFUNDED"].includes(invoice.status) && invoice.balancePaise > 0);
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
      const part = (type: string) => parts.find((entry) => entry.type === type)?.value || "00";
      const today = `${part("year")}-${part("month")}-${part("day")}`;
      const todayDate = new Date(`${today}T00:00:00Z`);
      const dayOfWeek = (todayDate.getUTCDay() + 6) % 7;
      const weekEnd = new Date(todayDate.getTime() + (6 - dayOfWeek) * 86400000).toISOString().slice(0, 10);
      const customerMap = new Map<string, { name: string; invoicedPaise: number; collectedPaise: number; outstandingPaise: number; overduePaise: number; invoiceCount: number; nextDueDate: string }>();
      let overduePaise = 0, dueThisWeekPaise = 0, dueLaterPaise = 0, notDuePaise = 0, missingDuePaise = 0;
      const dueBuckets = new Map<string, number>();
      for (const invoice of financial.sourceData.invoices.filter((item) => !["DRAFT", "CANCELLED", "REFUNDED"].includes(item.status))) {
        const row = customerMap.get(invoice.customerId) || { name: invoice.customerName || "Customer", invoicedPaise: 0, collectedPaise: 0, outstandingPaise: 0, overduePaise: 0, invoiceCount: 0, nextDueDate: "" };
        row.invoicedPaise += invoice.totalPaise;
        row.invoiceCount += 1;
        customerMap.set(invoice.customerId, row);
      }
      for (const invoice of invoices) {
        const dueDate = invoice.dueDate ? invoice.dueDate.slice(0, 10) : "";
        const validDue = /^\d{4}-\d{2}-\d{2}$/.test(dueDate);
        if (!validDue) {
          missingDuePaise += invoice.balancePaise;
        } else if (dueDate < today) {
          overduePaise += invoice.balancePaise;
        } else {
          notDuePaise += invoice.balancePaise;
          if (dueDate <= weekEnd) dueThisWeekPaise += invoice.balancePaise;
          else dueLaterPaise += invoice.balancePaise;
        }
        const ageDays = validDue ? Math.max(0, Math.floor((todayDate.getTime() - new Date(`${dueDate}T00:00:00Z`).getTime()) / 86400000)) : 0;
        const bucket = !validDue ? "Missing due date" : dueDate >= today ? "Not yet due" : ageDays <= 30 ? "1–30 days past due" : ageDays <= 60 ? "31–60 days past due" : ageDays <= 90 ? "61–90 days past due" : "90+ days past due";
        dueBuckets.set(bucket, (dueBuckets.get(bucket) || 0) + invoice.balancePaise);
        const id = invoice.customerId;
        const row = customerMap.get(id) || { name: invoice.customerName || "Customer", invoicedPaise: 0, collectedPaise: 0, outstandingPaise: 0, overduePaise: 0, invoiceCount: 0, nextDueDate: dueDate };
        row.outstandingPaise += invoice.balancePaise;
        if (validDue && dueDate < today) row.overduePaise += invoice.balancePaise;
        if (validDue && dueDate >= today && (!row.nextDueDate || dueDate < row.nextDueDate)) row.nextDueDate = dueDate;
        customerMap.set(id, row);
      }
      for (const payment of financial.sourceData.payments) {
        const row = customerMap.get(payment.customerId) || { name: payment.customerName || "Customer", invoicedPaise: 0, collectedPaise: 0, outstandingPaise: 0, overduePaise: 0, invoiceCount: 0, nextDueDate: "" };
        row.collectedPaise += payment.amountPaise;
        customerMap.set(payment.customerId, row);
      }
      return {
        asOfDate: today,
        outstandingPaise: overduePaise + notDuePaise + missingDuePaise,
        overduePaise,
        dueThisWeekPaise,
        dueLaterPaise,
        notDuePaise,
        dueBuckets: [...dueBuckets.entries()].map(([label, amountPaise]) => ({ label, amountPaise })),
        customers: [...customerMap.values()].sort((a, b) => b.outstandingPaise - a.outstandingPaise),
      };
    })(),
  };
}
