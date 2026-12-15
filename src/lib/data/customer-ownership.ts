"use server";

import { getCustomerById } from "./customers";
import { getProjects } from "./projects";
import { getInvoicesForExport } from "./invoices";
import { getPaymentsForExport } from "./payments";
import { getRefundsForExport } from "./refunds";
import { getExpensesForExport } from "./expenses";
import { getReferralPartners } from "./referrals";
import { getWorkerPayrollLedger } from "./payroll";

/** Loads the selected customer's profile and only that customer's overview data in one server-action round trip. */
export async function getCustomerOwnershipBundle(customerId: string) {
  const startedAt = performance.now();
  const customer = await getCustomerById(customerId);
  if (!customer) return null;

  const [projects, invoices, payments, refunds, expenses, referralPartners] = await Promise.all([
    getProjects({ customerId: customer.id, includeDetails: false }),
    getInvoicesForExport({ customerId: customer.id }),
    getPaymentsForExport({ customerId: customer.id }),
    getRefundsForExport({ customerId: customer.id }),
    getExpensesForExport({ customerId: customer.id }),
    getReferralPartners(customer.id),
  ]);
  const projectPayroll = await getWorkerPayrollLedger({ projectIds: projects.map((project) => project.id) });
  if (process.env.PERF_DIAGNOSTICS === "1") console.info("[perf:customer-ownership]", JSON.stringify({ stage: "bundle", durationMs: Math.round(performance.now() - startedAt), projectCount: projects.length, invoiceCount: invoices.length, paymentCount: payments.length, refundCount: refunds.length, expenseCount: expenses.length }));

  const projectIds = new Set(projects.map((project) => project.id));
  return {
    customer,
    projects,
    invoices,
    payments: payments.filter((payment) => payment.customerId === customer.id),
    refunds: refunds.filter((refund) => refund.customerId === customer.id),
    expenses: expenses.filter((expense) => expense.customerId === customer.id || (expense.projectId && projectIds.has(expense.projectId))),
    referrals: referralPartners.filter((partner) => partner.referredCustomerId === customer.id),
    projectPayroll,
  };
}
