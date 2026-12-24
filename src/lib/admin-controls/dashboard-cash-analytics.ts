import type { AdvanceOrderEntity, InvoiceEntity, PaymentEntity, RefundEntity } from "@/types/admin";
import type { ExtendedExpenseEntity } from "@/lib/data/expenses";

export type CashDivision = "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
export type DashboardMonthCashMetric = {
  key: string;
  label: string;
  start: string;
  end: string;
  invoiceCollectionsPaise: number;
  unallocatedProjectSettlementsPaise: number;
  advanceReceiptsPaise: number;
  refundsPaise: number;
  expensesPaidPaise: number;
  payrollPaidPaise: number;
  contractorPaidPaise: number;
  otherPaidCostsPaise: number;
  netCashProfitPaise: number;
};

export type DashboardCashAnalytics = {
  taxInvoiceCollections: { receivedPaise: number; refundPaise: number; netReceivedPaise: number; invoiceCount: number; receiptCount: number };
  advances: { receivedPaise: number; appliedPaise: number; unappliedPaise: number; pendingOrderBalancePaise: number };
  outstanding: { totalPaise: number; invoiceCount: number; overduePaise: number; overdue1To30Paise: number; overdue31To60Paise: number; overdueOver60Paise: number; notYetDuePaise: number; asOfDate: string };
  expenses: { paidPaise: number; incurredPaise: number; unpaidPaise: number };
  cashProfit: { taxInvoiceReceivedPaise: number; unallocatedProjectSettlementsPaise: number; customerRefundsPaise: number; operatingExpensesPaidPaise: number; payrollPaidPaise: number; contractorPaidPaise: number; otherRelevantPaidCostsPaise: number; totalPaidCostsPaise: number; netCashProfitPaise: number };
  annualTrend: DashboardMonthCashMetric[];
};

export type DashboardCashInput = {
  invoices: readonly InvoiceEntity[];
  payments: readonly PaymentEntity[];
  advances: readonly AdvanceOrderEntity[];
  advanceAllocations: readonly { advanceId: string; invoiceId: string; amountPaise: number; createdAt: string }[];
  expenses: readonly ExtendedExpenseEntity[];
  refunds: readonly RefundEntity[];
  payrollPayouts: readonly { id: string; amountPaise: number; entryDate: string; businessDivision: "WEB_DEV" | "DIGITAL_MKT" | "SHARED"; engagementType?: "FULL_TIME" | "CONTRACT" }[];
  otherPayouts: readonly { id: string; amountPaise: number; payoutDate: string }[];
};

const dateInRange = (date: string, from?: string, to?: string) => date.slice(0, 10) >= (from || "0000-01-01") && date.slice(0, 10) <= (to || "9999-12-31");
const validInvoice = (invoice: InvoiceEntity) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED" && invoice.status !== "REFUNDED";
const isTaxInvoice = (invoice: InvoiceEntity) => validInvoice(invoice) && invoice.invoiceType === "TAX_INVOICE";
const isDivision = (division: CashDivision, record: { businessDivision?: string }) => division === "COMBINED" || record.businessDivision === division;
const isExpenseDivision = (division: CashDivision, expense: ExtendedExpenseEntity) => division === "COMBINED" || expense.businessDivision === division || expense.businessDivision === "SHARED";
const roundedShare = (amount: number, division: CashDivision, percent: number) => division === "COMBINED" ? amount : Math.round(amount * percent / 100);
const inPaymentRange = (date: string, from?: string, to?: string) => dateInRange(date, from, to);

function indiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function rollingTwelveMonthRange(now = new Date()) {
  const india = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now) + "T12:00:00+05:30");
  const current = new Date(india.getFullYear(), india.getMonth(), 1);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - 11 + index, 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    return { key: monthKey(date), label: date.toLocaleDateString("en-IN", { month: "short" }), start: `${monthKey(date)}-01`, end: `${monthKey(date)}-${String(end.getDate()).padStart(2, "0")}` };
  });
  return months;
}

export function calculateDashboardCashAnalytics(input: DashboardCashInput, params: { division: CashDivision; from?: string; to?: string; asOfDate?: string; now?: Date }): DashboardCashAnalytics {
  const { division } = params;
  const today = params.asOfDate || indiaToday(params.now);
  const allTaxInvoices = input.invoices.filter((invoice) => isTaxInvoice(invoice) && isDivision(division, invoice));
  const invoiceIds = new Set(allTaxInvoices.map((invoice) => invoice.id));
  const selectedPayments = input.payments.filter((payment) => isDivision(division, payment) && inPaymentRange(payment.paymentDate, params.from, params.to));
  const invoiceReceipts = selectedPayments.filter((payment) => payment.invoiceId && invoiceIds.has(payment.invoiceId) && payment.allocationType !== "ADVANCE_DEPOSIT");
  const invoiceCollections = invoiceReceipts.reduce((sum, payment) => sum + payment.amountPaise, 0);
  const unallocatedProjectSettlements = selectedPayments.filter((payment) => payment.projectPaymentType === "SETTLEMENT" && !payment.invoiceId).reduce((sum, payment) => sum + payment.amountPaise, 0);
  const periodRefunds = input.refunds.filter((refund) => refund.status === "PROCESSED" && refund.refundMode !== "CREDIT_NOTE" && isDivision(division, refund) && dateInRange(refund.processedAt, params.from, params.to));
  const refundsPaid = periodRefunds.reduce((sum, refund) => sum + refund.refundAmountPaise, 0);
  const activeOutstanding = allTaxInvoices.filter((invoice) => invoice.balancePaise > 0);
  const overdue = activeOutstanding.filter((invoice) => invoice.dueDate < today);
  const daysLate = (dueDate: string) => Math.max(0, Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${dueDate.slice(0, 10)}T12:00:00Z`)) / 86400000));
  const pendingAdvances = input.advances.filter((advance) => advance.status !== "CANCELLED" && isDivision(division, advance));
  const advancesReceivedInPeriod = selectedPayments.filter((payment) => payment.allocationType === "ADVANCE_DEPOSIT").reduce((sum, payment) => sum + payment.amountPaise, 0);
  const appliedAdvances = input.advanceAllocations.filter((allocation) => dateInRange(allocation.createdAt, params.from, params.to) && input.advances.some((advance) => advance.id === allocation.advanceId && isDivision(division, advance))).reduce((sum, allocation) => sum + allocation.amountPaise, 0);
  const unappliedAdvancePaise = pendingAdvances.reduce((sum, advance) => sum + Math.max(0, advance.receivedPaise - input.advanceAllocations.filter((allocation) => allocation.advanceId === advance.id).reduce((allocated, allocation) => allocated + allocation.amountPaise, 0)), 0);
  const periodExpenses = input.expenses.filter((expense) => expense.paymentStatus !== "REVERSED" && isExpenseDivision(division, expense) && dateInRange(expense.expenseDate, params.from, params.to));
  const incurred = periodExpenses.reduce((sum, expense) => sum + roundedShare(expense.amountPaise, division, expense.businessDivision === "SHARED" ? division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent : 100), 0);
  const expensesPaid = periodExpenses.reduce((sum, expense) => sum + roundedShare(Math.min(expense.amountPaise, expense.paidPaise), division, expense.businessDivision === "SHARED" ? division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent : 100), 0);
  const periodPayrollEntries = input.payrollPayouts.filter((payout) => isDivision(division, payout) && dateInRange(payout.entryDate, params.from, params.to));
  const periodPayroll = periodPayrollEntries.filter((payout) => payout.engagementType !== "CONTRACT").reduce((sum, payout) => sum + payout.amountPaise, 0);
  const periodContractor = periodPayrollEntries.filter((payout) => payout.engagementType === "CONTRACT").reduce((sum, payout) => sum + payout.amountPaise, 0);
  const periodOtherPayouts = division === "COMBINED" ? input.otherPayouts.filter((payout) => dateInRange(payout.payoutDate, params.from, params.to)).reduce((sum, payout) => sum + payout.amountPaise, 0) : 0;
  const totalPaidCosts = expensesPaid + periodPayroll + periodContractor + periodOtherPayouts;

  const annualTrend = rollingTwelveMonthRange(params.now).map((month) => {
    const payments = input.payments.filter((payment) => isDivision(division, payment) && payment.paymentDate >= month.start && payment.paymentDate <= month.end);
    const collections = payments.filter((payment) => payment.invoiceId && invoiceIds.has(payment.invoiceId) && payment.allocationType !== "ADVANCE_DEPOSIT").reduce((sum, payment) => sum + payment.amountPaise, 0);
    const projectSettlements = payments.filter((payment) => payment.projectPaymentType === "SETTLEMENT" && !payment.invoiceId).reduce((sum, payment) => sum + payment.amountPaise, 0);
    const advances = payments.filter((payment) => payment.allocationType === "ADVANCE_DEPOSIT").reduce((sum, payment) => sum + payment.amountPaise, 0);
    const refunds = input.refunds.filter((refund) => refund.status === "PROCESSED" && refund.refundMode !== "CREDIT_NOTE" && isDivision(division, refund) && refund.processedAt >= month.start && refund.processedAt <= month.end).reduce((sum, refund) => sum + refund.refundAmountPaise, 0);
    const expenses = input.expenses.filter((expense) => expense.paymentStatus !== "REVERSED" && isExpenseDivision(division, expense) && expense.expenseDate >= month.start && expense.expenseDate <= month.end).reduce((sum, expense) => sum + roundedShare(Math.min(expense.amountPaise, expense.paidPaise), division, expense.businessDivision === "SHARED" ? division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent : 100), 0);
    const monthPayrollPayouts = input.payrollPayouts.filter((payout) => isDivision(division, payout) && payout.entryDate >= month.start && payout.entryDate <= month.end);
    const payroll = monthPayrollPayouts.filter((payout) => payout.engagementType !== "CONTRACT").reduce((sum, payout) => sum + payout.amountPaise, 0);
    const contractor = monthPayrollPayouts.filter((payout) => payout.engagementType === "CONTRACT").reduce((sum, payout) => sum + payout.amountPaise, 0);
    const other = division === "COMBINED" ? input.otherPayouts.filter((payout) => payout.payoutDate >= month.start && payout.payoutDate <= month.end).reduce((sum, payout) => sum + payout.amountPaise, 0) : 0;
    return { ...month, invoiceCollectionsPaise: collections, unallocatedProjectSettlementsPaise: projectSettlements, advanceReceiptsPaise: advances, refundsPaise: refunds, expensesPaidPaise: expenses, payrollPaidPaise: payroll, contractorPaidPaise: contractor, otherPaidCostsPaise: other, netCashProfitPaise: collections + projectSettlements - refunds - expenses - payroll - contractor - other };
  });

  return {
    taxInvoiceCollections: { receivedPaise: invoiceCollections, refundPaise: refundsPaid, netReceivedPaise: invoiceCollections - refundsPaid, invoiceCount: new Set(invoiceReceipts.map((payment) => payment.invoiceId)).size, receiptCount: invoiceReceipts.length },
    advances: { receivedPaise: advancesReceivedInPeriod, appliedPaise: appliedAdvances, unappliedPaise: unappliedAdvancePaise, pendingOrderBalancePaise: pendingAdvances.reduce((sum, advance) => sum + advance.balancePaise, 0) },
    outstanding: { totalPaise: activeOutstanding.reduce((sum, invoice) => sum + invoice.balancePaise, 0), invoiceCount: activeOutstanding.length, overduePaise: overdue.reduce((sum, invoice) => sum + invoice.balancePaise, 0), overdue1To30Paise: overdue.filter((invoice) => daysLate(invoice.dueDate) <= 30).reduce((sum, invoice) => sum + invoice.balancePaise, 0), overdue31To60Paise: overdue.filter((invoice) => daysLate(invoice.dueDate) > 30 && daysLate(invoice.dueDate) <= 60).reduce((sum, invoice) => sum + invoice.balancePaise, 0), overdueOver60Paise: overdue.filter((invoice) => daysLate(invoice.dueDate) > 60).reduce((sum, invoice) => sum + invoice.balancePaise, 0), notYetDuePaise: activeOutstanding.filter((invoice) => invoice.dueDate >= today).reduce((sum, invoice) => sum + invoice.balancePaise, 0), asOfDate: today },
    expenses: { paidPaise: expensesPaid, incurredPaise: incurred, unpaidPaise: Math.max(0, incurred - expensesPaid) },
    cashProfit: { taxInvoiceReceivedPaise: invoiceCollections, unallocatedProjectSettlementsPaise: unallocatedProjectSettlements, customerRefundsPaise: refundsPaid, operatingExpensesPaidPaise: expensesPaid, payrollPaidPaise: periodPayroll, contractorPaidPaise: periodContractor, otherRelevantPaidCostsPaise: periodOtherPayouts, totalPaidCostsPaise: totalPaidCosts, netCashProfitPaise: invoiceCollections + unallocatedProjectSettlements - refundsPaid - totalPaidCosts },
    annualTrend,
  };
}
