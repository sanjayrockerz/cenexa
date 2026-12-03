"use server";

import { getCustomers } from "./customers";
import { getProjects } from "./projects";
import { getWorkers } from "./workers";
import { getInvoices } from "./invoices";
import { getPayments } from "./payments";
import { getExpenses } from "./expenses";
import { getRefunds } from "./refunds";
import { getInquiries } from "./inquiries";
import { getCalendarEvents } from "./calendar";
import { getLeads } from "./leads";
import { getAuditLogs } from "./audit";
import { getCreditAgingReport } from "./credit-emi";
import { formatPaise } from "@/types/admin";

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
}

export interface FinancialOperationalMetrics {
  totalInvoicedPaise: number;
  totalCollectedPaise: number;
  totalOutstandingPaise: number;
  totalExpensesPaise: number;
  totalRefundsPaise: number;
  netProfitPaise: number;
  overdueInvoicesCount: number;
  paymentMethodsBreakdown: {
    upiPaise: number;
    bankPaise: number;
    cashPaise: number;
    cardPaise: number;
    chequePaise: number;
  };
}

export async function getFinancialOperationalMetrics(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED"
): Promise<FinancialOperationalMetrics> {
  const [invoices, payments, expenses, refunds] = await Promise.all([
    getInvoices({ division }),
    getPayments(division),
    getExpenses(division),
    getRefunds(division),
  ]);

  const totalInvoicedPaise = invoices.reduce((sum, i) => sum + i.totalPaise, 0);
  const totalCollectedPaise = payments.reduce((sum, p) => sum + p.amountPaise, 0);
  const totalOutstandingPaise = invoices.reduce((sum, i) => sum + i.balancePaise, 0);
  const totalExpensesPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const totalRefundsPaise = refunds.reduce((sum, r) => sum + r.refundAmountPaise, 0);

  // Net Profit = (Collections - Refunds) - Expenses (do not hide real business losses)
  const netProfitPaise = totalCollectedPaise - totalRefundsPaise - totalExpensesPaise;

  const overdueInvoicesCount = invoices.filter((i) => i.status === "OVERDUE").length;

  const paymentMethodsBreakdown = {
    upiPaise: payments.filter((p) => p.paymentMode === "UPI_QR").reduce((s, p) => s + p.amountPaise, 0),
    bankPaise: payments.filter((p) => p.paymentMode === "BANK_TRANSFER").reduce((s, p) => s + p.amountPaise, 0),
    cashPaise: payments.filter((p) => p.paymentMode === "CASH").reduce((s, p) => s + p.amountPaise, 0),
    cardPaise: payments.filter((p) => p.paymentMode === "CARD").reduce((s, p) => s + p.amountPaise, 0),
    chequePaise: payments.filter((p) => p.paymentMode === "CHEQUE").reduce((s, p) => s + p.amountPaise, 0),
  };

  return {
    totalInvoicedPaise,
    totalCollectedPaise,
    totalOutstandingPaise,
    totalExpensesPaise,
    totalRefundsPaise,
    netProfitPaise,
    overdueInvoicesCount,
    paymentMethodsBreakdown,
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
  };
}

export async function getDashboardOverviewData(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED"
) {
  const [financialMetrics, masterMetrics, payments, inquiries, events, leads, workers, auditLogs] =
    await Promise.all([
      getFinancialOperationalMetrics(division),
      getMasterDataOperationalMetrics(division),
      getPayments(division),
      getInquiries(),
      getCalendarEvents(),
      getLeads("ALL", division === "COMBINED" ? "ALL" : division),
      getWorkers({ division: division === "COMBINED" ? "ALL" : division, status: "ALL" }),
      getAuditLogs(10),
    ]);

  const stageCounts = ["NEW", "CONTACTED", "PROPOSAL_SENT", "NEGOTIATION", "WON"].map((stage) => {
    const items = leads.filter((l) => l.stage === stage);
    return {
      stage,
      count: items.length,
      valuePaise: items.reduce((s, l) => s + l.estimatedValuePaise, 0),
    };
  });

  return {
    financialMetrics,
    masterMetrics,
    recentTransactions: payments.slice(0, 10),
    recentInquiries: inquiries.slice(0, 5),
    upcomingEvents: events.slice(0, 5),
    leadFunnel: stageCounts,
    workers: workers.slice(0, 8),
    recentActivities: auditLogs,
  };
}

export async function getFinancialReportsData(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED"
) {
  const { requireMfaStepUpIfEnrolled } = await import("@/lib/auth/mfa");
  const mfaCheck = await requireMfaStepUpIfEnrolled();
  if (!mfaCheck.allowed) {
    throw new Error("MFA_STEP_UP_REQUIRED");
  }

  const [financial, aging, webDev, digitalMkt] = await Promise.all([
    getFinancialOperationalMetrics(division),
    getCreditAgingReport(division),
    getFinancialOperationalMetrics("WEB_DEV"),
    getFinancialOperationalMetrics("DIGITAL_MKT"),
  ]);

  return {
    financial,
    aging,
    divisionComparison: {
      webDev,
      digitalMkt,
    },
  };
}
