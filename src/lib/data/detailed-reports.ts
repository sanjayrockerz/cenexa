"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { getMfaGuardFailure, type MfaGuardedResult } from "@/lib/auth/mfa-result";
import { getFinancialOperationalMetrics } from "@/lib/data/dashboard-metrics";
import { getInvoicesForExport } from "@/lib/data/invoices";
import { getPaymentsForExport } from "@/lib/data/payments";
import { getAdvancesForExport } from "@/lib/data/advances";
import { getEmiPlans } from "@/lib/data/credit-emi";
import { getRefundsForExport } from "@/lib/data/refunds";
import { processedRefunds } from "@/lib/admin-controls/refund-status";
import {
  addBusinessCalendarDays,
  getBusinessDateString,
  normalizeAdminDateRange,
  timestampInBusinessRange,
} from "@/lib/admin-controls/date-range";
import { getExpensesForExport } from "@/lib/data/expenses";
import { getWorkerPayrollLedger } from "@/lib/data/payroll";
import { getReferralCommissionEvents, getReferralPartners, getReferralPayouts } from "@/lib/data/referrals";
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
  | "PROFIT_LOSS"
  | "CUSTOMER_PROFITABILITY";

export type ReportPeriod = "DAILY" | "WEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY" | "CUSTOM";

export interface DetailedReportChartPoint {
  label: string;
  amountPaise: number;
  tone: "blue" | "mint" | "coral" | "amber" | "violet" | "slate";
  isWaterfallBase?: number;
}

export interface DetailedReportDataset {
  reportKind: ReportKind;
  title: string;
  subtitle: string;
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  period: { from: string; to: string };
  isAsOf?: boolean;
  summary: { label: string; amountPaise: number; displayText?: string; tone?: "blue" | "mint" | "coral" | "amber" | "violet" | "slate" }[];
  chartType: "waterfall" | "bars";
  chartTitle: string;
  chartSeries: DetailedReportChartPoint[];
  columns: string[];
  rows: string[][];
}

function resolveDateRange(period: ReportPeriod, fromDate?: string, toDate?: string): { from: string; to: string } {
  const today = getBusinessDateString();
  if (period === "CUSTOM") {
    const from = fromDate || `${today.slice(0, 7)}-01`;
    const to = toDate || today;
    if (from > to) throw new Error("From date must be on or before To date.");
    return { from, to };
  }
  if (period === "DAILY") {
    const r = normalizeAdminDateRange("TODAY");
    return { from: r.from || today, to: r.to || today };
  }
  if (period === "WEEKLY") {
    return { from: addBusinessCalendarDays(today, -6), to: today };
  }
  if (period === "QUARTERLY") {
    const r = normalizeAdminDateRange("THIS_QUARTER");
    return { from: r.from || today, to: r.to || today };
  }
  if (period === "YEARLY") {
    const r = normalizeAdminDateRange("THIS_YEAR");
    return { from: r.from || today, to: r.to || today };
  }
  const r = normalizeAdminDateRange("THIS_MONTH");
  return { from: r.from || `${today.slice(0, 7)}-01`, to: r.to || today };
}

function monthKeysInRange(from: string, to: string): string[] {
  const keys: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const endY = Number(to.slice(0, 4));
  const endM = Number(to.slice(5, 7));
  while (y < endY || (y === endY && m <= endM)) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (keys.length > 36) break;
  }
  return keys;
}

type DetailedReportParams = {
  reportKind: ReportKind;
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  period: ReportPeriod;
  fromDate?: string;
  toDate?: string;
};

async function buildDetailedReportDataset(
  params: DetailedReportParams,
  supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"]
): Promise<DetailedReportDataset> {
  const { from, to } = resolveDateRange(params.period, params.fromDate, params.toDate);
  const inRange = (dt?: string) => Boolean(dt && dt.slice(0, 10) >= from && dt.slice(0, 10) <= to);
  const today = getBusinessDateString();

  const loadDivisionCustomerSet = async () => {
    if (params.division === "COMBINED") return null;
    const { data } = await supabase
      .from("customer_business_divisions")
      .select("customer_id")
      .eq("division_code", params.division);
    return new Set((data || []).map((r) => String((r as { customer_id: string }).customer_id)));
  };

  if (params.reportKind === "WORKER_PAY") {
    const entries = await getWorkerPayrollLedger({
      division: params.division,
    });
    const workerMap = new Map<
      string,
      {
        code: string;
        name: string;
        earnedPaise: number;
        payoutPaise: number;
        advancePaise: number;
        recoveryPaise: number;
      }
    >();
    for (const e of entries) {
      if (!inRange(e.entryDate)) continue;
      const cur = workerMap.get(e.workerId) || {
        code: e.workerId.slice(0, 8),
        name: e.workerName || "Worker",
        earnedPaise: 0,
        payoutPaise: 0,
        advancePaise: 0,
        recoveryPaise: 0,
      };
      if (["SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADJUSTMENT"].includes(e.entryType)) {
        cur.earnedPaise += e.amountPaise;
      } else if (e.entryType === "PAYOUT") {
        cur.payoutPaise += e.amountPaise;
      } else if (e.entryType === "ADVANCE_GIVEN") {
        cur.advancePaise += e.amountPaise;
      } else if (e.entryType === "ADVANCE_RECOVERY") {
        cur.recoveryPaise += e.amountPaise;
      }
      workerMap.set(e.workerId, cur);
    }
    const rowsList = [...workerMap.values()].sort((a, b) => b.earnedPaise - a.earnedPaise);
    const totalEarned = rowsList.reduce((s, w) => s + w.earnedPaise, 0);
    const totalPaid = rowsList.reduce((s, w) => s + w.payoutPaise, 0);
    const totalAdv = rowsList.reduce((s, w) => s + w.advancePaise, 0);
    const totalRec = rowsList.reduce((s, w) => s + w.recoveryPaise, 0);
    const periodNet = totalEarned - totalPaid - totalRec;

    return {
      reportKind: "WORKER_PAY",
      title: "Worker Compensation Report",
      subtitle: "Period-scoped compensation accruals, payouts, advances and recoveries (MFA protected)",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Period Earned", amountPaise: totalEarned, tone: "violet" },
        { label: "Period Paid Out", amountPaise: totalPaid, tone: "mint" },
        { label: "Advances Given", amountPaise: totalAdv, tone: "amber" },
        { label: "Period Net Payable", amountPaise: periodNet, tone: "blue" },
      ],
      chartType: "bars",
      chartTitle: "Compensation earned vs paid out",
      chartSeries: rowsList.slice(0, 8).map((w) => ({
        label: w.name,
        amountPaise: w.earnedPaise,
        tone: "violet",
      })),
      columns: ["Worker Code", "Name", "Period Earned", "Period Paid", "Advances", "Recoveries", "Period Net"],
      rows: rowsList.map((w) => [
        w.code,
        w.name,
        (w.earnedPaise / 100).toFixed(2),
        (w.payoutPaise / 100).toFixed(2),
        (w.advancePaise / 100).toFixed(2),
        (w.recoveryPaise / 100).toFixed(2),
        ((w.earnedPaise - w.payoutPaise - w.recoveryPaise) / 100).toFixed(2),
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
    const periodRefs = processedRefunds(refunds).filter((r) => timestampInBusinessRange(r.processedAt, { from, to }));
    const cashBankRefunds = periodRefs.filter((r) => r.refundMode !== "CREDIT_NOTE").reduce((s, r) => s + r.refundAmountPaise, 0);
    const creditNoteAdj = periodRefs.filter((r) => r.refundMode === "CREDIT_NOTE").reduce((s, r) => s + r.refundAmountPaise, 0);

    return {
      reportKind: "GST",
      title: "GST & Non-GST Tax Report",
      subtitle: "Authoritative CGST, SGST, IGST, Non-GST billing and refund/credit-note distinctions",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Taxable Value (GST)", amountPaise: taxable, tone: "blue" },
        { label: "Total GST", amountPaise: cgst + sgst + igst, tone: "violet" },
        { label: "CGST + SGST", amountPaise: cgst + sgst, tone: "mint" },
        { label: "IGST", amountPaise: igst, tone: "amber" },
        { label: "Non-GST Billed", amountPaise: nonGstInvoices.reduce((s, i) => s + i.totalPaise, 0), tone: "slate" },
        { label: "Cash/Bank Refunds", amountPaise: cashBankRefunds, tone: "coral" },
        { label: "Credit Note Adj.", amountPaise: creditNoteAdj, tone: "amber" },
      ],
      chartType: "bars",
      chartTitle: "Tax & billing components",
      chartSeries: [
        { label: "Taxable Value", amountPaise: taxable, tone: "blue" },
        { label: "CGST", amountPaise: cgst, tone: "violet" },
        { label: "SGST", amountPaise: sgst, tone: "mint" },
        { label: "IGST", amountPaise: igst, tone: "amber" },
        { label: "Non-GST", amountPaise: nonGstInvoices.reduce((s, i) => s + i.totalPaise, 0), tone: "slate" },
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
    const [invoices, payments, refunds] = await Promise.all([
      getInvoicesForExport({ division: params.division, status: "ALL", dateFrom: from, dateTo: to }),
      getPaymentsForExport({ division: params.division, dateFrom: from, dateTo: to }),
      getRefundsForExport({ division: params.division, dateFrom: from, dateTo: to }),
    ]);
    const invs = invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
    const periodRefs = processedRefunds(refunds).filter((r) => timestampInBusinessRange(r.processedAt, { from, to }));
    const cashRefunds = periodRefs.filter((r) => r.refundMode !== "CREDIT_NOTE").reduce((s, r) => s + r.refundAmountPaise, 0);
    const invoicedTotal = invs.reduce((s, i) => s + i.totalPaise, 0);
    const collectedTotal = payments.reduce((s, p) => s + p.amountPaise, 0);
    const periodOutstanding = invs.reduce((s, i) => s + i.balancePaise, 0);

    return {
      reportKind: "REVENUE_COLLECTION",
      title: "Revenue & Collections Report",
      subtitle: "Issued invoice value, actual gross receipts and cash/bank refund outflows",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Invoiced Value", amountPaise: invoicedTotal, tone: "blue" },
        { label: "Gross Collections", amountPaise: collectedTotal, tone: "mint" },
        { label: "Cash/Bank Refunds", amountPaise: cashRefunds, tone: "coral" },
        { label: "Net Collections", amountPaise: collectedTotal - cashRefunds, tone: "violet" },
      ],
      chartType: "bars",
      chartTitle: "Billing vs collections summary",
      chartSeries: [
        { label: "Invoiced", amountPaise: invoicedTotal, tone: "blue" },
        { label: "Gross Collected", amountPaise: collectedTotal, tone: "mint" },
        { label: "Cash Refunds", amountPaise: cashRefunds, tone: "coral" },
        { label: "Unpaid (Period)", amountPaise: periodOutstanding, tone: "amber" },
      ],
      columns: ["Receipt / Ref", "Date", "Customer", "Division", "Payment Mode", "Allocation Type", "Amount"],
      rows: payments.map((p) => [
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
    const orderTotal = advs.reduce((s, a) => s + a.totalOrderValuePaise, 0);
    const received = advs.reduce((s, a) => s + a.receivedPaise, 0);
    const remaining = advs.reduce((s, a) => s + a.balancePaise, 0);
    return {
      reportKind: "ADVANCES",
      title: "Advance Orders Report",
      subtitle: "Advance order commitments, collected amounts and remaining balances",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Total Order Value", amountPaise: orderTotal, tone: "blue" },
        { label: "Received So Far", amountPaise: received, tone: "mint" },
        { label: "Remaining Balance", amountPaise: remaining, tone: "amber" },
      ],
      chartType: "bars",
      chartTitle: "Advance order realization",
      chartSeries: [
        { label: "Order Value", amountPaise: orderTotal, tone: "blue" },
        { label: "Received", amountPaise: received, tone: "mint" },
        { label: "Remaining", amountPaise: remaining, tone: "amber" },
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
    const allInvoices = await getInvoicesForExport({ division: params.division, status: "ALL" });
    const open = allInvoices.filter(
      (i) => !["DRAFT", "CANCELLED", "PAID", "REFUNDED"].includes(i.status) && i.balancePaise > 0
    );
    const todayUtc = Date.parse(`${today}T00:00:00Z`);
    let notDue = 0,
      dueToday = 0,
      b1_30 = 0,
      b31_60 = 0,
      b61_90 = 0,
      b90 = 0,
      missing = 0;
    for (const inv of open) {
      const due = inv.dueDate ? inv.dueDate.slice(0, 10) : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) {
        missing += inv.balancePaise;
      } else if (due > today) {
        notDue += inv.balancePaise;
      } else if (due === today) {
        dueToday += inv.balancePaise;
      } else {
        const days = Math.max(1, Math.floor((todayUtc - Date.parse(`${due}T00:00:00Z`)) / 86400000));
        if (days <= 30) b1_30 += inv.balancePaise;
        else if (days <= 60) b31_60 += inv.balancePaise;
        else if (days <= 90) b61_90 += inv.balancePaise;
        else b90 += inv.balancePaise;
      }
    }
    const total = notDue + dueToday + b1_30 + b31_60 + b61_90 + b90 + missing;
    return {
      reportKind: "CREDIT_AGEING",
      title: "Credit & Receivables Ageing",
      subtitle: `As-of ${today} (Asia/Kolkata) due-date ageing across open invoice obligations`,
      division: params.division,
      period: { from: today, to: today },
      isAsOf: true,
      summary: [
        { label: "Total Open", amountPaise: total, tone: "blue" },
        { label: "Not Yet Due", amountPaise: notDue, tone: "mint" },
        { label: "Due Today", amountPaise: dueToday, tone: "amber" },
        { label: "Overdue (All)", amountPaise: b1_30 + b31_60 + b61_90 + b90, tone: "coral" },
      ],
      chartType: "bars",
      chartTitle: "As-of due-date ageing buckets",
      chartSeries: [
        { label: "Not yet due", amountPaise: notDue, tone: "mint" },
        { label: "Due today", amountPaise: dueToday, tone: "amber" },
        { label: "1–30d overdue", amountPaise: b1_30, tone: "blue" },
        { label: "31–60d overdue", amountPaise: b31_60, tone: "amber" },
        { label: "61–90d overdue", amountPaise: b61_90, tone: "coral" },
        { label: "90+d overdue", amountPaise: b90, tone: "coral" },
        ...(missing > 0 ? [{ label: "Missing due date", amountPaise: missing, tone: "slate" as const }] : []),
      ],
      columns: ["Ageing Bucket", "Outstanding (INR)"],
      rows: [
        ["Not yet due", (notDue / 100).toFixed(2)],
        ["Due today", (dueToday / 100).toFixed(2)],
        ["1–30 days overdue", (b1_30 / 100).toFixed(2)],
        ["31–60 days overdue", (b31_60 / 100).toFixed(2)],
        ["61–90 days overdue", (b61_90 / 100).toFixed(2)],
        ["90+ days overdue", (b90 / 100).toFixed(2)],
        ["Missing due date", (missing / 100).toFixed(2)],
        ["Total Open Receivables", (total / 100).toFixed(2)],
      ],
    };
  }

  if (params.reportKind === "EMI") {
    const plans = await getEmiPlans(params.division, undefined, { dateFrom: from, dateTo: to });
    const allInst = plans.flatMap((p) => p.instalments);
    const activePrincipal = plans.filter((p) => p.status === "ACTIVE").reduce((s, p) => s + p.totalPrincipalPaise, 0);
    const collectedInst = allInst.filter((i) => i.status === "PAID").reduce((s, i) => s + i.amountPaise, 0);
    const overdueInst = allInst.filter((i) => i.status !== "PAID" && i.dueDate < today).reduce((s, i) => s + i.amountPaise, 0);
    const upcomingInst = allInst.filter((i) => i.status !== "PAID" && i.dueDate >= today).reduce((s, i) => s + i.amountPaise, 0);
    return {
      reportKind: "EMI",
      title: "EMI Plans & Instalments Report",
      subtitle: "Active EMI schedules, collected instalments and remaining overdue/upcoming dues",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Active Principal", amountPaise: activePrincipal, tone: "blue" },
        { label: "Collected Instalments", amountPaise: collectedInst, tone: "mint" },
        { label: "Upcoming Instalments", amountPaise: upcomingInst, tone: "amber" },
        { label: "Overdue Instalments", amountPaise: overdueInst, tone: "coral" },
      ],
      chartType: "bars",
      chartTitle: "EMI instalment status",
      chartSeries: [
        { label: "Active Principal", amountPaise: activePrincipal, tone: "blue" },
        { label: "Collected", amountPaise: collectedInst, tone: "mint" },
        { label: "Upcoming", amountPaise: upcomingInst, tone: "amber" },
        { label: "Overdue", amountPaise: overdueInst, tone: "coral" },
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
    const refs = processedRefunds(await getRefundsForExport({ division: params.division, dateFrom: from, dateTo: to })).filter(
      (r) => timestampInBusinessRange(r.processedAt, { from, to })
    );
    const cashOut = refs.filter((r) => r.refundMode !== "CREDIT_NOTE").reduce((s, r) => s + r.refundAmountPaise, 0);
    const creditNote = refs.filter((r) => r.refundMode === "CREDIT_NOTE").reduce((s, r) => s + r.refundAmountPaise, 0);
    return {
      reportKind: "REFUNDS",
      title: "Refunds & Credit Adjustments Report",
      subtitle: "Separating actual cash/bank refund outflows from non-cash credit note adjustments",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Cash / Bank Refunds", amountPaise: cashOut, tone: "coral" },
        { label: "Credit Note Adjustments", amountPaise: creditNote, tone: "amber" },
        { label: "Total Processed", amountPaise: cashOut + creditNote, tone: "blue" },
      ],
      chartType: "bars",
      chartTitle: "Refunds by settlement mode",
      chartSeries: [
        { label: "Bank Transfer", amountPaise: refs.filter((r) => r.refundMode === "BANK_TRANSFER").reduce((s, r) => s + r.refundAmountPaise, 0), tone: "coral" },
        { label: "Cash", amountPaise: refs.filter((r) => r.refundMode === "CASH").reduce((s, r) => s + r.refundAmountPaise, 0), tone: "amber" },
        { label: "Credit Note (Non-Cash)", amountPaise: creditNote, tone: "violet" },
      ],
      columns: ["Refund No.", "Date", "Customer", "Division", "Mode", "Classification", "Reason", "Amount"],
      rows: refs.map((r) => [
        r.refundNumber,
        r.processedAt.slice(0, 10),
        r.customerName || "Customer",
        r.businessDivision,
        r.refundMode,
        r.refundMode === "CREDIT_NOTE" ? "Non-cash Credit Adj." : "Actual Outflow",
        r.reason,
        (r.refundAmountPaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "EXPENSES_BUDGET") {
    const months = monthKeysInRange(from, to);
    const [filtered, budgetRes] = await Promise.all([
      getExpensesForExport({ division: params.division, dateFrom: from, dateTo: to }),
      months.length
        ? supabase
            .from("expense_budgets")
            .select("category, business_division, period_month, budget_paise")
            .in("period_month", months)
        : Promise.resolve({ data: [] }),
    ]);

    const actualForDiv = (e: (typeof filtered)[number]) => {
      if (params.division === "COMBINED" || e.businessDivision !== "SHARED") return e.amountPaise;
      const pct = params.division === "WEB_DEV" ? e.sharedWebDevPercent : e.sharedDigitalMktPercent;
      return Math.round((e.amountPaise * pct) / 100);
    };

    const catActuals = new Map<string, number>();
    for (const e of filtered.filter((x) => x.paymentStatus !== "REVERSED")) {
      catActuals.set(e.category, (catActuals.get(e.category) || 0) + actualForDiv(e));
    }

    const catBudgets = new Map<string, number>();
    for (const row of (budgetRes.data || []) as { category: string; business_division: string; budget_paise: number }[]) {
      if (params.division === "COMBINED" || row.business_division === params.division || row.business_division === "COMBINED") {
        catBudgets.set(row.category, (catBudgets.get(row.category) || 0) + Number(row.budget_paise || 0));
      }
    }

    const totalActual = [...catActuals.values()].reduce((s, v) => s + v, 0);
    const totalBudget = [...catBudgets.values()].reduce((s, v) => s + v, 0);
    const hasBudgets = catBudgets.size > 0;

    return {
      reportKind: "EXPENSES_BUDGET",
      title: "Expenses & Budgets Report",
      subtitle: "Allocated operating expenses compared against persisted approved budgets",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Actual Expenses", amountPaise: totalActual, tone: "coral" },
        {
          label: "Approved Budget",
          amountPaise: totalBudget,
          displayText: hasBudgets ? undefined : "Not configured",
          tone: "blue",
        },
        {
          label: "Budget Variance",
          amountPaise: hasBudgets ? totalBudget - totalActual : 0,
          displayText: hasBudgets ? undefined : "Not configured",
          tone: hasBudgets && totalBudget - totalActual < 0 ? "coral" : "mint",
        },
      ],
      chartType: "bars",
      chartTitle: "Actual expenses by category",
      chartSeries: [...catActuals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([cat, amt]) => ({
          label: cat,
          amountPaise: amt,
          tone: catBudgets.has(cat) && amt > (catBudgets.get(cat) || 0) ? "coral" : "amber",
        })),
      columns: ["Expense No.", "Date", "Category", "Vendor", "Division", "Status", "Allocated Actual", "Category Budget"],
      rows: filtered.map((e) => {
        const b = catBudgets.get(e.category);
        return [
          e.expenseNumber,
          e.expenseDate,
          e.category,
          e.vendorName,
          e.businessDivision,
          e.paymentStatus,
          (actualForDiv(e) / 100).toFixed(2),
          b !== undefined ? (b / 100).toFixed(2) : "Not configured",
        ];
      }),
    };
  }

  if (params.reportKind === "REFERRALS") {
    const [partners, commissions, payouts, divCustomers] = await Promise.all([
      getReferralPartners(),
      getReferralCommissionEvents({ dateFrom: from, dateTo: to }),
      getReferralPayouts(),
      loadDivisionCustomerSet(),
    ]);
    const scopedPartners = partners.filter(
      (p) => !divCustomers || (p.referredCustomerId && divCustomers.has(p.referredCustomerId))
    );
    const partnerIds = new Set(scopedPartners.map((p) => p.id));
    const periodComm = commissions.filter((c) => partnerIds.has(c.partnerId) && inRange(c.eventDate));
    const periodPay = payouts.filter((p) => partnerIds.has(p.partnerId) && inRange(p.payoutDate));

    const earnedByPartner = new Map<string, number>();
    for (const c of periodComm) {
      const signed = c.eventType === "REVERSAL_ADJUSTMENT" ? -c.amountPaise : c.amountPaise;
      earnedByPartner.set(c.partnerId, (earnedByPartner.get(c.partnerId) || 0) + signed);
    }
    const paidByPartner = new Map<string, number>();
    for (const p of periodPay) {
      paidByPartner.set(p.partnerId, (paidByPartner.get(p.partnerId) || 0) + p.amountPaise);
    }

    const totalEarned = [...earnedByPartner.values()].reduce((s, v) => s + v, 0);
    const totalPaid = [...paidByPartner.values()].reduce((s, v) => s + v, 0);
    const totalAsOfBalance = scopedPartners.reduce((s, p) => s + p.balancePaise, 0);

    return {
      reportKind: "REFERRALS",
      title: "Referral Commissions Report",
      subtitle: "Period-scoped referral commission accruals and payouts with as-of payable balance",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Period Earned", amountPaise: totalEarned, tone: "mint" },
        { label: "Period Paid", amountPaise: totalPaid, tone: "blue" },
        { label: "As-Of Balance Due", amountPaise: totalAsOfBalance, tone: "amber" },
      ],
      chartType: "bars",
      chartTitle: "Partner commission earned (period)",
      chartSeries: scopedPartners.slice(0, 8).map((p) => ({
        label: p.partnerName,
        amountPaise: earnedByPartner.get(p.id) || 0,
        tone: "mint",
      })),
      columns: ["Code", "Partner", "Referred Customer", "Policy", "Period Earned", "Period Paid", "As-Of Balance"],
      rows: scopedPartners.map((p) => [
        p.partnerCode,
        p.partnerName,
        p.referredCustomerName || "—",
        p.policyType,
        ((earnedByPartner.get(p.id) || 0) / 100).toFixed(2),
        ((paidByPartner.get(p.id) || 0) / 100).toFixed(2),
        (p.balancePaise / 100).toFixed(2),
      ]),
    };
  }

  if (params.reportKind === "CLIENT_SPEND") {
    const [allSpends, divCustomers] = await Promise.all([getClientSpends(), loadDivisionCustomerSet()]);
    const spends = allSpends.filter(
      (s) => inRange(s.spendDate) && (!divCustomers || (s.customerId && divCustomers.has(s.customerId)))
    );
    const deposited = spends.filter((s) => s.fundingType === "CLIENT_FUNDED" || s.fundingType === "PASS_THROUGH_FUND").reduce((sum, x) => sum + (x.budgetDepositedPaise || 0), 0);
    const clientSpent = spends.filter((s) => s.fundingType === "CLIENT_FUNDED" || s.fundingType === "PASS_THROUGH_FUND").reduce((sum, x) => sum + (x.amountPaise || 0), 0);
    const agencySpent = spends.filter((s) => s.fundingType === "RECOVERABLE_POST_PAY" || s.fundingType === "AGENCY_POSTPAY_RECOVERABLE").reduce((sum, x) => sum + (x.amountPaise || 0), 0);
    const recovered = spends.reduce((sum, x) => sum + (x.recoveredPaise || 0), 0);

    return {
      reportKind: "CLIENT_SPEND",
      title: "Client Ad Spend & Funds Report",
      subtitle: "Pass-through client-funded deposits and agency-funded recoverable spend (separate from agency revenue)",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Client Deposits", amountPaise: deposited, tone: "blue" },
        { label: "Client-Funded Spend", amountPaise: clientSpent, tone: "amber" },
        { label: "Agency Recoverable", amountPaise: agencySpent, tone: "coral" },
        { label: "Recovered", amountPaise: recovered, tone: "mint" },
      ],
      chartType: "bars",
      chartTitle: "Pass-through vs agency-funded spend",
      chartSeries: [
        { label: "Client Deposits", amountPaise: deposited, tone: "blue" },
        { label: "Client-Funded Spend", amountPaise: clientSpent, tone: "amber" },
        { label: "Agency-Funded Spend", amountPaise: agencySpent, tone: "coral" },
        { label: "Recovered", amountPaise: recovered, tone: "mint" },
      ],
      columns: ["Spend Code", "Date", "Customer", "Platform", "Funding Model", "Deposited", "Spent", "Recovered", "Rebilled"],
      rows: spends.map((s) => [
        s.spendCode,
        s.spendDate || "—",
        s.customerName || "Customer",
        s.platformVendor || "—",
        s.fundingType,
        ((s.budgetDepositedPaise || 0) / 100).toFixed(2),
        ((s.amountPaise || 0) / 100).toFixed(2),
        ((s.recoveredPaise || 0) / 100).toFixed(2),
        s.reBilledInvoiceNumber ? "YES" : "NO",
      ]),
    };
  }

  if (params.reportKind === "CUSTOMER_PROFITABILITY") {
    const [invoices, payments, expenses] = await Promise.all([
      getInvoicesForExport({ division: params.division, status: "ALL", dateFrom: from, dateTo: to }),
      getPaymentsForExport({ division: params.division, dateFrom: from, dateTo: to }),
      getExpensesForExport({ division: params.division, dateFrom: from, dateTo: to }),
    ]);
    const issued = invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
    const custMap = new Map<
      string,
      {
        name: string;
        division: string;
        invoicedPaise: number;
        collectedPaise: number;
        directExpensePaise: number;
        minDate: string;
        maxDate: string;
      }
    >();
    const touch = (id: string, name: string, division: string, dt: string) => {
      const cur = custMap.get(id) || {
        name,
        division,
        invoicedPaise: 0,
        collectedPaise: 0,
        directExpensePaise: 0,
        minDate: dt,
        maxDate: dt,
      };
      if (dt && (!cur.minDate || dt < cur.minDate)) cur.minDate = dt;
      if (dt && (!cur.maxDate || dt > cur.maxDate)) cur.maxDate = dt;
      custMap.set(id, cur);
      return cur;
    };
    for (const inv of issued) {
      const cur = touch(inv.customerId, inv.customerName || "Customer", inv.businessDivision, inv.issueDate.slice(0, 10));
      cur.invoicedPaise += inv.totalPaise;
    }
    for (const pay of payments) {
      const cur = touch(pay.customerId, pay.customerName || "Customer", pay.businessDivision, pay.paymentDate.slice(0, 10));
      cur.collectedPaise += pay.amountPaise;
    }
    for (const exp of expenses.filter((e) => e.customerId && e.paymentStatus !== "REVERSED")) {
      const cur = touch(exp.customerId!, exp.customerName || "Customer", exp.businessDivision, exp.expenseDate.slice(0, 10));
      cur.directExpensePaise += exp.amountPaise;
    }

    const list = [...custMap.values()].sort(
      (a, b) => (b.invoicedPaise - b.directExpensePaise) - (a.invoicedPaise - a.directExpensePaise)
    );
    const totInv = list.reduce((s, r) => s + r.invoicedPaise, 0);
    const totCol = list.reduce((s, r) => s + r.collectedPaise, 0);
    const totExp = list.reduce((s, r) => s + r.directExpensePaise, 0);

    return {
      reportKind: "CUSTOMER_PROFITABILITY",
      title: "Customer & Service Profitability",
      subtitle: "Per-customer invoiced revenue, collections, direct costs and service activity timeline",
      division: params.division,
      period: { from, to },
      summary: [
        { label: "Invoiced Value", amountPaise: totInv, tone: "blue" },
        { label: "Collections", amountPaise: totCol, tone: "mint" },
        { label: "Direct Costs", amountPaise: totExp, tone: "amber" },
        { label: "Customer Contribution", amountPaise: totInv - totExp, tone: totInv - totExp < 0 ? "coral" : "violet" },
      ],
      chartType: "bars",
      chartTitle: "Top customer contribution (invoiced less direct costs)",
      chartSeries: list.slice(0, 8).map((c) => ({
        label: c.name,
        amountPaise: c.invoicedPaise - c.directExpensePaise,
        tone: c.invoicedPaise - c.directExpensePaise < 0 ? "coral" : "mint",
      })),
      columns: ["Customer", "Division", "Activity Timeline", "Invoiced", "Collected", "Direct Costs", "Contribution"],
      rows: list.map((c) => [
        c.name,
        c.division,
        c.minDate === c.maxDate ? c.minDate : `${c.minDate} to ${c.maxDate}`,
        (c.invoicedPaise / 100).toFixed(2),
        (c.collectedPaise / 100).toFixed(2),
        (c.directExpensePaise / 100).toFixed(2),
        ((c.invoicedPaise - c.directExpensePaise) / 100).toFixed(2),
      ]),
    };
  }

  // PROFIT_LOSS default — FIXED: passes { from, to } to getFinancialOperationalMetrics!
  const fin = await getFinancialOperationalMetrics(params.division, { from, to });
  const totalAccruedCosts = fin.totalExpensesPaise + fin.totalPayrollAccruedPaise + fin.totalReferralAccruedPaise;
  const afterExpenses = fin.totalInvoicedPaise - fin.totalExpensesPaise;
  const afterPayroll = afterExpenses - fin.totalPayrollAccruedPaise;

  return {
    reportKind: "PROFIT_LOSS",
    title: "Profit & Loss Statement",
    subtitle: "Operational contribution: invoice-basis value less accrued expenses, payroll and referral commissions",
    division: params.division,
    period: { from, to },
    summary: [
      { label: "Invoice Value", amountPaise: fin.totalInvoicedPaise, tone: "blue" },
      { label: "Accrued Costs", amountPaise: totalAccruedCosts, tone: "amber" },
      { label: "Contribution", amountPaise: fin.netProfitPaise, tone: fin.netProfitPaise < 0 ? "coral" : "mint" },
    ],
    chartType: "waterfall",
    chartTitle: "Revenue-to-contribution breakdown",
    chartSeries: [
      { label: "Invoice value", amountPaise: fin.totalInvoicedPaise, tone: "blue", isWaterfallBase: 0 },
      { label: "Expenses", amountPaise: -fin.totalExpensesPaise, tone: "amber", isWaterfallBase: fin.totalInvoicedPaise },
      { label: "Payroll", amountPaise: -fin.totalPayrollAccruedPaise, tone: "violet", isWaterfallBase: afterExpenses },
      { label: "Referrals", amountPaise: -fin.totalReferralAccruedPaise, tone: "coral", isWaterfallBase: afterPayroll },
      { label: "Contribution", amountPaise: fin.netProfitPaise, tone: fin.netProfitPaise < 0 ? "coral" : "mint", isWaterfallBase: 0 },
    ],
    columns: ["Metric", "Amount (INR)"],
    rows: [
      ["Invoice Value (Issued)", (fin.totalInvoicedPaise / 100).toFixed(2)],
      ["Gross Collections (Cash/Bank)", (fin.actualGrossCollectionsPaise / 100).toFixed(2)],
      ["Refunds Processed", (fin.totalRefundsPaise / 100).toFixed(2)],
      ["Operating Expenses (Allocated)", (fin.totalExpensesPaise / 100).toFixed(2)],
      ["Payroll Accrued", (fin.totalPayrollAccruedPaise / 100).toFixed(2)],
      ["Referral Commissions Accrued", (fin.totalReferralAccruedPaise / 100).toFixed(2)],
      ["Operational Contribution", (fin.netProfitPaise / 100).toFixed(2)],
    ],
  };
}

export async function getDetailedReportDataset(
  params: DetailedReportParams
): Promise<MfaGuardedResult<DetailedReportDataset>> {
  const { supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  const mfaFailure = getMfaGuardFailure(mfa);
  if (mfaFailure) return mfaFailure;

  return { ok: true, data: await buildDetailedReportDataset(params, supabase) };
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
