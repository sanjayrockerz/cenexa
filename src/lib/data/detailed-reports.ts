"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { getFinancialOperationalMetrics } from "@/lib/data/dashboard-metrics";
import { getInvoicesForExport } from "@/lib/data/invoices";
import { getPaymentsForExport } from "@/lib/data/payments";
import { getAdvancesForExport } from "@/lib/data/advances";
import { getCreditAgingReport, getEmiPlans } from "@/lib/data/credit-emi";
import { getRefundsForExport } from "@/lib/data/refunds";
import { processedRefunds } from "@/lib/admin-controls/refund-status";
import { timestampInBusinessRange } from "@/lib/admin-controls/date-range";
import { getExpensesForExport } from "@/lib/data/expenses";
import { getWorkerPayrollSummaries } from "@/lib/data/payroll";
import { getReferralPartners } from "@/lib/data/referrals";
import { getClientSpends } from "@/lib/data/client-spend";

export type ReportKind =
  | "GST"
  | "REVENUE_COLLECTION"
  | "ADVANCES"
  | "CREDIT_AGEING"
  | "EMI"
  | "REFUNDS"
  | "EXPENSES_BUDGET"
  | "WORKER_PAY"
  | "REFERRALS"
  | "CLIENT_SPEND"
  | "PROFIT_LOSS";

export type ReportPeriod = "DAILY" | "WEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY" | "CUSTOM";

function resolveDateRange(period: ReportPeriod, fromDate?: string, toDate?: string): { from: string; to: string } {
  const now = new Date();
  const to = toDate || now.toISOString().slice(0, 10);
  if (period === "CUSTOM" && fromDate) return { from: fromDate, to };
  const d = new Date(now);
  if (period === "DAILY") return { from: to, to };
  if (period === "WEEKLY") {
    d.setDate(d.getDate() - 7);
    return { from: d.toISOString().slice(0, 10), to };
  }
  if (period === "QUARTERLY") {
    d.setMonth(d.getMonth() - 3);
    return { from: d.toISOString().slice(0, 10), to };
  }
  if (period === "YEARLY") {
    d.setFullYear(d.getFullYear() - 1);
    return { from: d.toISOString().slice(0, 10), to };
  }
  // MONTHLY default
  return { from: `${to.slice(0, 7)}-01`, to };
}

export async function getDetailedReportDataset(params: {
  reportKind: ReportKind;
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  period: ReportPeriod;
  fromDate?: string;
  toDate?: string;
}) {
  const { from, to } = resolveDateRange(params.period, params.fromDate, params.toDate);
  const inRange = (dt?: string) => Boolean(dt && dt.slice(0, 10) >= from && dt.slice(0, 10) <= to);

  if (params.reportKind === "WORKER_PAY") {
    const mfa = await requireMfaStepUpIfEnrolled();
    if (!mfa.allowed) {
      throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
    }
    const summaries = await getWorkerPayrollSummaries(params.division);
    return {
      title: "Worker Payroll Report",
      period: { from, to },
      summary: [
        { label: "Total Earned", amountPaise: summaries.reduce((s, w) => s + w.earnedCompensationPaise, 0) },
        { label: "Total Paid Out", amountPaise: summaries.reduce((s, w) => s + w.actualPayoutPaise, 0) },
        { label: "Outstanding Liability", amountPaise: summaries.reduce((s, w) => s + w.outstandingLiabilityPaise, 0) },
      ],
      columns: ["Worker Code", "Name", "Status", "Earned", "Paid", "Advances", "Recoveries", "Pending"],
      rows: summaries.map((w) => [
        w.workerCode,
        w.workerName,
        w.workerStatus,
        (w.earnedCompensationPaise / 100).toFixed(2),
        (w.actualPayoutPaise / 100).toFixed(2),
        (w.workerAdvancePaise / 100).toFixed(2),
        (w.advanceRecoveryPaise / 100).toFixed(2),
        (w.outstandingLiabilityPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "GST") {
    const [invoices, refunds] = await Promise.all([
      getInvoicesForExport({ division: params.division, status: "ALL", dateFrom: from, dateTo: to }),
      getRefundsForExport({ division: params.division, dateFrom: from, dateTo: to }),
    ]);
    const issued = invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
    const gstInvoices = issued.filter((i) => i.gstEnabled);
    const nonGstInvoices = issued.filter((i) => !i.gstEnabled);
    const taxable = gstInvoices.reduce((s, i) => s + Math.max(0, i.subtotalPaise - (i.discountPaise || 0)), 0);
    const cgst = gstInvoices.reduce((s, i) => s + (i.cgstPaise || 0), 0);
    const sgst = gstInvoices.reduce((s, i) => s + (i.sgstPaise || 0), 0);
    const igst = gstInvoices.reduce((s, i) => s + (i.igstPaise || 0), 0);
    const refundAdj = processedRefunds(refunds).filter((r) => timestampInBusinessRange(r.processedAt, { from, to })).reduce((s, r) => s + r.refundAmountPaise, 0);

    return {
      title: "GST & Non-GST Tax Report",
      period: { from, to },
      summary: [
        { label: "Taxable Value (GST)", amountPaise: taxable },
        { label: "Total GST", amountPaise: cgst + sgst + igst },
        { label: "CGST", amountPaise: cgst },
        { label: "SGST", amountPaise: sgst },
        { label: "IGST", amountPaise: igst },
        { label: "Non-GST Billed", amountPaise: nonGstInvoices.reduce((s, i) => s + i.totalPaise, 0) },
        { label: "Refund Adjustments", amountPaise: refundAdj },
      ],
      columns: ["Invoice No.", "Date", "Customer", "Type", "GST?", "Rate %", "Taxable", "CGST", "SGST", "IGST", "Total"],
      rows: issued.map((i) => [
        i.invoiceNumber,
        i.issueDate,
        i.customerName || "Customer",
        i.invoiceType,
        i.gstEnabled ? "GST" : "NON-GST",
        String(i.gstRatePercent || 0),
        (Math.max(0, i.subtotalPaise - (i.discountPaise || 0)) / 100).toFixed(2),
        ((i.cgstPaise || 0) / 100).toFixed(2),
        ((i.sgstPaise || 0) / 100).toFixed(2),
        ((i.igstPaise || 0) / 100).toFixed(2),
        (i.totalPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "REVENUE_COLLECTION") {
    const [invoices, payments] = await Promise.all([
      getInvoicesForExport({ division: params.division, status: "ALL", dateFrom: from, dateTo: to }),
      getPaymentsForExport({ division: params.division, dateFrom: from, dateTo: to }),
    ]);
    const invs = invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
    const pays = payments;
    return {
      title: "Revenue & Collection Report",
      period: { from, to },
      summary: [
        { label: "Invoiced Value", amountPaise: invs.reduce((s, i) => s + i.totalPaise, 0) },
        { label: "Actual Collections", amountPaise: pays.reduce((s, p) => s + p.amountPaise, 0) },
      { label: "Outstanding Balance (issued invoices in period)", amountPaise: invs.reduce((s, i) => s + i.balancePaise, 0) },
      ],
      columns: ["Receipt / Ref", "Date", "Customer", "Division", "Payment Mode", "Allocation Type", "Amount"],
      rows: pays.map((p) => [
        p.paymentNumber || p.id.slice(0, 8),
        p.paymentDate,
        p.customerName || "Customer",
        p.businessDivision,
        p.paymentMode,
        p.allocationType,
        (p.amountPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "ADVANCES") {
    const advs = await getAdvancesForExport({ division: params.division, dateFrom: from, dateTo: to });
    return {
      title: "Advance Orders Report",
      period: { from, to },
      summary: [
        { label: "Total Order Value", amountPaise: advs.reduce((s, a) => s + a.totalOrderValuePaise, 0) },
        { label: "Received So Far", amountPaise: advs.reduce((s, a) => s + a.receivedPaise, 0) },
        { label: "Remaining Balance", amountPaise: advs.reduce((s, a) => s + a.balancePaise, 0) },
      ],
      columns: ["Advance No.", "Customer", "Division", "Status", "Order Total", "Received", "Balance", "Next Due"],
      rows: advs.map((a) => [
        a.advanceNumber,
        a.customerName || "Customer",
        a.businessDivision,
        a.status,
        (a.totalOrderValuePaise / 100).toFixed(2),
        (a.receivedPaise / 100).toFixed(2),
        (a.balancePaise / 100).toFixed(2),
        a.instalments.find((i) => i.status !== "PAID")?.dueDate || "Settled",
      ]),
    };
  }

  if (params.reportKind === "CREDIT_AGEING") {
    const aging = await getCreditAgingReport(params.division);
    return {
      title: "Credit & Receivables Ageing (0-30 / 31-60 / 61-90 / 90+)",
      period: { from, to },
      summary: [
        { label: "0–30 Days", amountPaise: aging.bucket0to30Paise },
        { label: "31–60 Days", amountPaise: aging.bucket31to60Paise },
        { label: "61–90 Days", amountPaise: aging.bucket61to90Paise },
        { label: "90+ Days", amountPaise: aging.bucket90PlusPaise },
      ],
      columns: ["Bucket", "Outstanding (INR)"],
      rows: [
        ["0–30 Days", (aging.bucket0to30Paise / 100).toFixed(2)],
        ["31–60 Days", (aging.bucket31to60Paise / 100).toFixed(2)],
        ["61–90 Days", (aging.bucket61to90Paise / 100).toFixed(2)],
        ["90+ Days", (aging.bucket90PlusPaise / 100).toFixed(2)],
        ["Total Credit Outstanding", (aging.totalOutstandingPaise / 100).toFixed(2)],
      ],
    };
  }

  if (params.reportKind === "EMI") {
    const plans = await getEmiPlans(params.division, undefined, { dateFrom: from, dateTo: to });
    const allInst = plans.flatMap((p) => p.instalments);
    const today = new Date().toISOString().slice(0, 10);
    return {
      title: "EMI Plans & Instalments Report",
      period: { from, to },
      summary: [
        { label: "Active Plans Principal", amountPaise: plans.filter((p) => p.status === "ACTIVE").reduce((s, p) => s + p.totalPrincipalPaise, 0) },
        { label: "Collected Instalments", amountPaise: allInst.filter((i) => i.status === "PAID").reduce((s, i) => s + i.amountPaise, 0) },
        { label: "Overdue Instalments", amountPaise: allInst.filter((i) => i.status !== "PAID" && i.dueDate < today).reduce((s, i) => s + i.amountPaise, 0) },
      ],
      columns: ["EMI No.", "Customer", "Division", "Status", "Principal", "Down Payment", "Total Payable", "Instalments Paid"],
      rows: plans.map((p) => [
        p.emiNumber,
        p.customerName || "Customer",
        p.businessDivision,
        p.status,
        (p.totalPrincipalPaise / 100).toFixed(2),
        (p.downPaymentPaise / 100).toFixed(2),
        (p.totalPayablePaise / 100).toFixed(2),
        `${p.instalments.filter((i) => i.status === "PAID").length}/${p.durationMonths}`,
      ]),
    };
  }

  if (params.reportKind === "REFUNDS") {
    const refs = processedRefunds(await getRefundsForExport({ division: params.division, dateFrom: from, dateTo: to }));
    return {
      title: "Refunds & Credit Adjustments Report",
      period: { from, to },
      summary: [
        { label: "Total Refunded", amountPaise: refs.reduce((s, r) => s + r.refundAmountPaise, 0) },
      ],
      columns: ["Refund No.", "Date", "Customer", "Division", "Mode", "Reason", "Amount"],
      rows: refs.map((r) => [
        r.refundNumber,
        r.processedAt.slice(0, 10),
        r.customerName || "Customer",
        r.businessDivision,
        r.refundMode,
        r.reason,
        (r.refundAmountPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "EXPENSES_BUDGET") {
    const filtered = await getExpensesForExport({ division: params.division, dateFrom: from, dateTo: to });
    const catTotals = new Map<string, number>();
    for (const e of filtered) {
      catTotals.set(e.category, (catTotals.get(e.category) || 0) + e.amountPaise);
    }
    const totalActual = filtered.reduce((s, e) => s + e.amountPaise, 0);
    return {
      title: "Expenses Report",
      period: { from, to },
      summary: [
        { label: "Actual Expenses", amountPaise: totalActual },
      ],
      columns: ["Expense No.", "Date", "Category", "Vendor", "Division", "Status", "Amount"],
      rows: filtered.map((e) => [
        e.expenseNumber,
        e.expenseDate,
        e.category,
        e.vendorName,
        e.businessDivision,
        e.paymentStatus,
        (e.amountPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "REFERRALS") {
    const partners = await getReferralPartners();
    return {
      title: "Referral Commissions Report",
      period: { from, to },
      summary: [
        { label: "Earned Commissions", amountPaise: partners.reduce((s, p) => s + p.earnedPaise, 0) },
        { label: "Paid Commissions", amountPaise: partners.reduce((s, p) => s + p.paidPaise, 0) },
        { label: "Outstanding Liability", amountPaise: partners.reduce((s, p) => s + p.balancePaise, 0) },
      ],
      columns: ["Code", "Partner", "Referred Customer", "Policy", "Earned", "Paid", "Balance"],
      rows: partners.map((p) => [
        p.partnerCode,
        p.partnerName,
        p.referredCustomerName || "—",
        p.policyType,
        (p.earnedPaise / 100).toFixed(2),
        (p.paidPaise / 100).toFixed(2),
        (p.balancePaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "CLIENT_SPEND") {
    const allSpends = await getClientSpends();
    const spends = allSpends.filter((s) => inRange(s.spendDate));
    return {
      title: "Historical Client Funds Reconciliation",
      period: { from, to },
      summary: [
        { label: "Client Funds Deposited", amountPaise: spends.reduce((s, x) => s + (x.budgetDepositedPaise || 0), 0) },
        { label: "Total Spent", amountPaise: spends.reduce((s, x) => s + (x.amountPaise || 0), 0) },
        { label: "Recovered", amountPaise: spends.reduce((s, x) => s + (x.recoveredPaise || 0), 0) },
      ],
      columns: ["Spend Code", "Date", "Customer", "Platform", "Funding Model", "Spent", "Recovered", "Rebilled"],
      rows: spends.map((s) => [
        s.spendCode,
        s.spendDate || "—",
        s.customerName || "Customer",
        s.platformVendor || "—",
        s.fundingType,
        ((s.amountPaise || 0) / 100).toFixed(2),
        ((s.recoveredPaise || 0) / 100).toFixed(2),
        s.reBilledInvoiceNumber ? "YES" : "NO",
      ]),
    };
  }

  // PROFIT_LOSS default
  const fin = await getFinancialOperationalMetrics(params.division);
  return {
    title: "Profit & Loss Statement",
    period: { from, to },
    summary: [
      { label: "Invoiced Revenue", amountPaise: fin.totalInvoicedPaise },
      { label: "Collections", amountPaise: fin.totalCollectedPaise },
      { label: "Refunds", amountPaise: fin.totalRefundsPaise },
      { label: "Operating Expenses", amountPaise: fin.totalExpensesPaise },
      { label: "Payroll Accrued", amountPaise: fin.totalPayrollAccruedPaise },
      { label: "Referrals Accrued", amountPaise: fin.totalReferralAccruedPaise },
      { label: "Net Profit / Loss", amountPaise: fin.netProfitPaise },
    ],
    columns: ["Metric", "Amount (INR)"],
    rows: [
      ["Invoiced Revenue", (fin.totalInvoicedPaise / 100).toFixed(2)],
      ["Collections", (fin.totalCollectedPaise / 100).toFixed(2)],
      ["Refunds", (fin.totalRefundsPaise / 100).toFixed(2)],
      ["Operating Expenses", (fin.totalExpensesPaise / 100).toFixed(2)],
      ["Payroll Accrued", (fin.totalPayrollAccruedPaise / 100).toFixed(2)],
      ["Referrals Accrued", (fin.totalReferralAccruedPaise / 100).toFixed(2)],
      ["Net Profit / Loss", (fin.netProfitPaise / 100).toFixed(2)],
    ],
  };
}

export async function upsertExpenseBudget(input: {
  category: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT" | "SHARED" | "COMBINED";
  periodMonth: string;
  budgetPaise: number;
}) {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase.from("expense_budgets").upsert(
    {
      category: input.category,
      business_division: input.businessDivision,
      period_month: input.periodMonth,
      budget_paise: input.budgetPaise,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "category,business_division,period_month" }
  );
  if (error) throw new Error(error.message);
}
