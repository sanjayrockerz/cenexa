"use server";

import { z } from "zod";
import { requireAdminRpcSession } from "@/lib/auth/require-admin";
import { getProjectById } from "./projects";
import { getPayments } from "./payments";
import { getInvoices } from "./invoices";
import { getAdvanceOrders, getProjectAdvanceAllocations } from "./advances";
import { getRefunds } from "./refunds";
import { reconcileProjectBilling } from "@/lib/admin-controls/project-reconciliation";

export async function getProjectPaymentContext(projectId: string) {
  const id = z.string().uuid().parse(projectId);
  const project = await getProjectById(id);
  if (!project) throw new Error("Project not found.");
  const [customerPayments, customerInvoices, customerAdvances, customerRefunds, allocations] = await Promise.all([
    getPayments(project.businessDivision, project.customerId),
    getInvoices({ customerId: project.customerId }),
    getAdvanceOrders(project.businessDivision, project.customerId),
    getRefunds(project.businessDivision, project.customerId),
    getProjectAdvanceAllocations(id),
  ]);
  const invoices = customerInvoices.filter((invoice) => invoice.projectId === id);
  const advances = customerAdvances.filter((advance) => advance.projectId === id);
  const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
  const advanceIds = new Set(advances.map((advance) => advance.id));
  const payments = customerPayments.filter((payment) => payment.projectId === id ||
    (payment.invoiceId && invoiceIds.has(payment.invoiceId)) ||
    (payment.advanceId && advanceIds.has(payment.advanceId)));
  const reconciliation = reconcileProjectBilling({
    projectId: id,
    contractValuePaise: project.agreedValuePaise,
    invoices: invoices.map((invoice) => ({ id: invoice.id, invoiceType: invoice.invoiceType, status: invoice.status, totalPaise: invoice.totalPaise, balancePaise: invoice.balancePaise })),
    payments: payments.map((payment) => ({ id: payment.id, projectId: payment.projectId, invoiceId: payment.invoiceId, advanceId: payment.advanceId, amountPaise: payment.amountPaise })),
    advances: advances.map((advance) => ({ id: advance.id, receivedPaise: advance.receivedPaise })),
    refunds: customerRefunds.filter((refund) => invoiceIds.has(refund.invoiceId) || (refund.advanceId && advanceIds.has(refund.advanceId))).map((refund) => ({ invoiceId: refund.invoiceId, advanceId: refund.advanceId, refundAmountPaise: refund.refundAmountPaise, refundMode: refund.refundMode, status: refund.status })),
    allocations: allocations.map((allocation) => ({ advanceId: allocation.advanceId, invoiceProjectId: allocation.invoiceProjectId, amountPaise: allocation.amountPaise })),
  });
  return { project, invoices, advances, payments, allocations, reconciliation };
}

export async function getFinalSettlementPaymentIds(projectIds: string[]): Promise<string[]> {
  const ids = z.array(z.string().uuid()).max(100).parse([...new Set(projectIds)]);
  if (!ids.length) return [];
  const { rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("get_final_settlement_payment_ids", { p_project_ids: ids } as never);
  if (error) throw new Error(error.message);
  return ((data || []) as { payment_id: string }[]).map((row) => row.payment_id);
}
