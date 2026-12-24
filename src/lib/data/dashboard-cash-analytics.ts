"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { calculateDashboardCashAnalytics, rollingTwelveMonthRange, type CashDivision } from "@/lib/admin-controls/dashboard-cash-analytics";
import { getInvoicesForExport } from "./invoices";
import { getPaymentsForExport } from "./payments";
import { getAdvanceOrders } from "./advances";
import { getExpensesForExport } from "./expenses";
import { getRefundsForExport } from "./refunds";
import { getWorkerPayrollLedger } from "./payroll";
import { getReferralPayouts } from "./referrals";

export type DashboardCashDetailMetric = "TAX_INVOICES" | "ADVANCES" | "OUTSTANDING" | "CASH_PROFIT" | "EXPENSES";
export type DashboardCashDetailRow = {
  id: string;
  number: string;
  name: string;
  date: string;
  dueDate?: string;
  division?: string;
  amountPaise: number;
  receivedPaise: number;
  periodReceivedPaise?: number;
  advanceAppliedPaise?: number;
  pendingPaise: number;
  status: string;
  meta?: string;
  href?: string;
  receipts?: Array<{ id: string; date: string; method: string; amountPaise: number; reference?: string }>;
};

export async function getDashboardCashAnalytics(input: { division: CashDivision; from?: string; to?: string }) {
  const months = rollingTwelveMonthRange();
  const periodStart = input.from && input.from < months[0].start ? input.from : months[0].start;
  const paymentFrom = input.from ? periodStart : undefined;
  const paymentTo = input.to ? (input.to > months[months.length - 1].end ? input.to : months[months.length - 1].end) : undefined;
  const [invoices, payments, advances, expenses, refunds, payrollLedger, payouts] = await Promise.all([
    getInvoicesForExport({ division: input.division, status: "ALL" }),
    getPaymentsForExport({ division: input.division, dateFrom: paymentFrom, dateTo: paymentTo }),
    getAdvanceOrders(input.division),
    getExpensesForExport({ division: input.division, dateFrom: paymentFrom, dateTo: paymentTo, status: "ALL" }),
    getRefundsForExport({ division: input.division, dateFrom: paymentFrom, dateTo: paymentTo, status: "ALL" }),
    getWorkerPayrollLedger({ division: "COMBINED" }),
    getReferralPayouts(),
  ]);
  const { supabase } = await requireAdminSession();
  const advanceAllocations: Array<{ advanceId: string; invoiceId: string; amountPaise: number; createdAt: string }> = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("advance_allocations").select("advance_id, invoice_id, amount_paise, allocated_at").order("allocated_at", { ascending: true }).order("id", { ascending: true }).range(offset, offset + 499);
    if (error) throw new Error(`Failed to load advance applications for cash analytics: ${error.message}`);
    for (const row of data || []) advanceAllocations.push({ advanceId: String(row.advance_id), invoiceId: String(row.invoice_id), amountPaise: Number(row.amount_paise || 0), createdAt: String(row.allocated_at) });
    if ((data || []).length < 500) break;
  }
  return calculateDashboardCashAnalytics({
    invoices,
    payments,
    advances,
    advanceAllocations,
    expenses,
    refunds,
    payrollPayouts: payrollLedger.filter((entry) => entry.entryType === "PAYOUT").map((entry) => ({ id: entry.id, amountPaise: entry.amountPaise, entryDate: entry.entryDate, businessDivision: entry.businessDivision, engagementType: entry.workerEngagementType })),
    otherPayouts: payouts.map((payout) => ({ id: payout.id, amountPaise: payout.amountPaise, payoutDate: payout.payoutDate })),
  }, { division: input.division, from: input.from, to: input.to });
}

export async function getDashboardCashDetails(input: {
  metric: DashboardCashDetailMetric;
  division: CashDivision;
  from?: string;
  to?: string;
  query?: string;
  status?: string;
  sort?: "DATE_DESC" | "AMOUNT_DESC" | "OLDEST_DUE";
  page?: number;
  pageSize?: number;
}) {
  await requireAdminSession();
  const page = Math.max(1, Math.min(10000, input.page || 1));
  const pageSize = Math.max(1, Math.min(50, input.pageSize || 10));
  const query = (input.query || "").trim().toLocaleLowerCase("en-IN");
  const inRange = (date: string) => (!input.from || date.slice(0, 10) >= input.from) && (!input.to || date.slice(0, 10) <= input.to);
  const matching = (row: DashboardCashDetailRow) => (!query || `${row.number} ${row.name} ${row.meta || ""}`.toLocaleLowerCase("en-IN").includes(query)) && (input.metric === "OUTSTANDING" || !input.status || input.status === "ALL" || row.status === input.status);
  let rows: DashboardCashDetailRow[] = [];

  if (input.metric === "TAX_INVOICES" || input.metric === "OUTSTANDING") {
    const invoices = await getInvoicesForExport({ division: input.division, status: "ALL" });
    const invoiceIds = new Set(invoices.filter((invoice) => invoice.invoiceType === "TAX_INVOICE").map((invoice) => invoice.id));
    const payments = await getPaymentsForExport({ division: input.division, dateFrom: input.from, dateTo: input.to });
    const invoicePayments = payments.filter((payment) => payment.invoiceId && invoiceIds.has(payment.invoiceId) && payment.allocationType !== "ADVANCE_DEPOSIT");
    rows = invoices.filter((invoice) => invoice.invoiceType === "TAX_INVOICE" && invoice.status !== "DRAFT" && invoice.status !== "CANCELLED" && invoice.status !== "REFUNDED").map((invoice) => {
      const receipts = invoicePayments.filter((payment) => payment.invoiceId === invoice.id).map((payment) => ({ id: payment.paymentNumber, date: payment.paymentDate, method: payment.paymentMode.replaceAll("_", " "), amountPaise: payment.amountPaise, reference: payment.referenceNote }));
      const amountPaise = invoice.totalPaise;
      const receivedPaise = invoice.paidPaise;
      return { id: invoice.id, number: invoice.invoiceNumber, name: invoice.customerName || "Customer", date: invoice.issueDate, dueDate: invoice.dueDate, division: invoice.businessDivision, amountPaise, receivedPaise, periodReceivedPaise: receipts.reduce((sum, receipt) => sum + receipt.amountPaise, 0), advanceAppliedPaise: invoice.advanceAppliedPaise || 0, pendingPaise: invoice.balancePaise, status: invoice.balancePaise <= 0 ? "PAID" : receivedPaise + (invoice.advanceAppliedPaise || 0) > 0 ? "PARTIAL" : "UNPAID", meta: invoice.customerName || "Customer", href: `/admin/finance/invoices?invoiceId=${encodeURIComponent(invoice.id)}`, receipts };
    }).filter((row) => input.metric === "OUTSTANDING" ? row.pendingPaise > 0 : inRange(row.date) || (row.periodReceivedPaise || 0) > 0);
    if (input.metric === "OUTSTANDING") rows = rows.filter((row) => !input.status || input.status === "ALL" || (input.status === "OVERDUE" ? Boolean(row.dueDate && row.dueDate < new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())) : input.status === "NOT_DUE" ? Boolean(row.dueDate && row.dueDate >= new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())) : true));
  } else if (input.metric === "ADVANCES") {
    const [advances, payments] = await Promise.all([getAdvanceOrders(input.division), getPaymentsForExport({ division: input.division, dateFrom: input.from, dateTo: input.to })]);
    const { supabase } = await requireAdminSession();
    const advanceIds = advances.map((advance) => advance.id);
    const appliedByAdvance = new Map<string, number>();
    for (let offset = 0; offset < advanceIds.length; offset += 200) {
      const { data, error } = await supabase.from("advance_allocations").select("advance_id, amount_paise").in("advance_id", advanceIds.slice(offset, offset + 200)).order("id", { ascending: true });
      if (error) throw new Error(`Failed to load applied advance balances: ${error.message}`);
      for (const row of data || []) appliedByAdvance.set(String(row.advance_id), (appliedByAdvance.get(String(row.advance_id)) || 0) + Number(row.amount_paise || 0));
    }
    rows = advances.filter((advance) => advance.status !== "CANCELLED").map((advance) => {
      const receipts = payments.filter((payment) => payment.allocationType === "ADVANCE_DEPOSIT" && payment.advanceId === advance.id).map((payment) => ({ id: payment.paymentNumber, date: payment.paymentDate, method: payment.paymentMode.replaceAll("_", " "), amountPaise: payment.amountPaise, reference: payment.referenceNote }));
      return { id: advance.id, number: advance.advanceNumber, name: advance.customerName || "Customer", date: advance.createdAt, division: advance.businessDivision, amountPaise: advance.totalOrderValuePaise, receivedPaise: advance.receivedPaise, periodReceivedPaise: receipts.reduce((sum, receipt) => sum + receipt.amountPaise, 0), advanceAppliedPaise: appliedByAdvance.get(advance.id) || 0, pendingPaise: advance.balancePaise, status: advance.status, meta: advance.invoiceNumber ? `Invoice ${advance.invoiceNumber}` : "Advance order", href: `/admin/finance/advances?advanceId=${encodeURIComponent(advance.id)}`, receipts };
    }).filter((row) => inRange(row.date) || (row.periodReceivedPaise || 0) > 0);
  } else if (input.metric === "EXPENSES") {
    const expenses = await getExpensesForExport({ division: input.division, dateFrom: input.from, dateTo: input.to, status: "ALL" });
    rows = expenses.filter((expense) => expense.paymentStatus !== "REVERSED").map((expense) => ({ id: expense.id, number: expense.expenseNumber, name: expense.vendorName, date: expense.expenseDate, division: expense.businessDivision, amountPaise: expense.amountPaise, receivedPaise: expense.paidPaise, pendingPaise: Math.max(0, expense.amountPaise - expense.paidPaise), status: expense.paymentStatus, meta: `${expense.category.replaceAll("_", " ")} · Expense date used; no separate settlement date is stored`, href: "/admin/finance/expenses" }));
  } else {
    const [invoices, payments, expenses, refunds, payroll, payouts] = await Promise.all([
      getInvoicesForExport({ division: input.division, status: "ALL" }), getPaymentsForExport({ division: input.division, dateFrom: input.from, dateTo: input.to }),
      getExpensesForExport({ division: input.division, dateFrom: input.from, dateTo: input.to, status: "ALL" }), getRefundsForExport({ division: input.division, dateFrom: input.from, dateTo: input.to, status: "ALL" }),
      getWorkerPayrollLedger({ division: "COMBINED" }), getReferralPayouts(),
    ]);
    const taxIds = new Set(invoices.filter((invoice) => invoice.invoiceType === "TAX_INVOICE" && invoice.status !== "CANCELLED" && invoice.status !== "DRAFT" && invoice.status !== "REFUNDED").map((invoice) => invoice.id));
    const invoiceMap = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const receiptRows: DashboardCashDetailRow[] = payments.filter((payment) => payment.invoiceId && taxIds.has(payment.invoiceId) && payment.allocationType !== "ADVANCE_DEPOSIT").map((payment) => ({ id: payment.id, number: payment.paymentNumber, name: invoiceMap.get(payment.invoiceId!)?.customerName || "Customer", date: payment.paymentDate, amountPaise: payment.amountPaise, receivedPaise: payment.amountPaise, pendingPaise: 0, status: "COLLECTION", meta: `${payment.invoiceNumber || "Tax invoice"} · ${payment.paymentMode.replaceAll("_", " ")}${payment.referenceNote ? ` · ${payment.referenceNote}` : ""}` }));
    const projectSettlementRows: DashboardCashDetailRow[] = payments.filter((payment) => payment.projectPaymentType === "SETTLEMENT" && !payment.invoiceId).map((payment) => ({ id: payment.id, number: payment.paymentNumber, name: payment.customerName || "Customer", date: payment.paymentDate, amountPaise: payment.amountPaise, receivedPaise: payment.amountPaise, pendingPaise: 0, status: "PROJECT SETTLEMENT", meta: `${payment.projectName || "Project"} · ${payment.paymentMode.replaceAll("_", " ")}` }));
    const refundRows: DashboardCashDetailRow[] = refunds.filter((refund) => refund.status === "PROCESSED" && refund.refundMode !== "CREDIT_NOTE").map((refund) => ({ id: refund.id, number: refund.refundNumber, name: refund.customerName, date: refund.processedAt, amountPaise: refund.refundAmountPaise, receivedPaise: -refund.refundAmountPaise, pendingPaise: 0, status: "REFUND", meta: `${refund.invoiceNumber} · ${refund.refundMode}` }));
    const expenseRows: DashboardCashDetailRow[] = expenses.filter((expense) => expense.paymentStatus !== "REVERSED" && expense.paidPaise > 0).map((expense) => ({ id: expense.id, number: expense.expenseNumber, name: expense.vendorName, date: expense.expenseDate, amountPaise: expense.paidPaise, receivedPaise: -expense.paidPaise, pendingPaise: 0, status: "PAID COST", meta: `${expense.category} · Expense date used; no separate settlement date is stored` }));
    const payrollRows: DashboardCashDetailRow[] = payroll.filter((entry) => entry.entryType === "PAYOUT" && (input.division === "COMBINED" || entry.businessDivision === input.division) && inRange(entry.entryDate)).map((entry) => ({ id: entry.id, number: entry.entryCode, name: entry.workerName, date: entry.entryDate, amountPaise: entry.amountPaise, receivedPaise: -entry.amountPaise, pendingPaise: 0, status: entry.workerEngagementType === "CONTRACT" ? "CONTRACTOR PAYOUT" : "PAYROLL PAYOUT", meta: entry.projectName || "Worker compensation payout" }));
    const otherRows: DashboardCashDetailRow[] = (input.division === "COMBINED" ? payouts.filter((payout) => inRange(payout.payoutDate)).map((payout) => ({ id: payout.id, number: "Referral payout", name: "Referral partner", date: payout.payoutDate, amountPaise: payout.amountPaise, receivedPaise: -payout.amountPaise, pendingPaise: 0, status: "OTHER PAID COST", meta: payout.paymentMode })) : []);
    rows = [...receiptRows, ...projectSettlementRows, ...refundRows, ...expenseRows, ...payrollRows, ...otherRows];
  }

  rows = rows.filter(matching);
  if (input.sort === "AMOUNT_DESC") rows.sort((a, b) => b.amountPaise - a.amountPaise || b.date.localeCompare(a.date));
  else if (input.sort === "OLDEST_DUE") rows.sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31"));
  else rows.sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  const totals = rows.reduce((sum, row) => ({ amountPaise: sum.amountPaise + row.amountPaise, receivedPaise: sum.receivedPaise + (row.periodReceivedPaise ?? row.receivedPaise), pendingPaise: sum.pendingPaise + row.pendingPaise }), { amountPaise: 0, receivedPaise: 0, pendingPaise: 0 });
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize, totalPages: Math.max(1, Math.ceil(rows.length / pageSize)), totals };
}
