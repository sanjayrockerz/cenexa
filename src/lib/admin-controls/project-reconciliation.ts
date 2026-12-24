export interface ProjectInvoiceFact {
  id: string;
  invoiceType: string;
  status: string;
  totalPaise: number;
  balancePaise: number;
}

export interface ProjectPaymentFact {
  id: string;
  projectId?: string;
  invoiceId?: string;
  advanceId?: string;
  amountPaise: number;
}

export interface ProjectAdvanceFact {
  id: string;
  receivedPaise: number;
}

export interface ProjectRefundFact {
  invoiceId: string;
  advanceId?: string;
  refundAmountPaise: number;
  refundMode: string;
  status: string;
}

export interface ProjectAllocationFact {
  advanceId: string;
  invoiceProjectId?: string;
  amountPaise: number;
}

export interface ProjectReconciliationInput {
  projectId: string;
  contractValuePaise: number;
  invoices: ProjectInvoiceFact[];
  payments: ProjectPaymentFact[];
  advances: ProjectAdvanceFact[];
  refunds: ProjectRefundFact[];
  allocations: ProjectAllocationFact[];
}

export function reconcileProjectBilling(input: ProjectReconciliationInput) {
  const activeInvoices = input.invoices.filter((invoice) => invoice.status !== "CANCELLED" && invoice.status !== "DRAFT");
  const invoiceById = new Map(input.invoices.map((invoice) => [invoice.id, invoice]));
  const advanceIds = new Set(input.advances.map((advance) => advance.id));
  const standardInvoices = activeInvoices.filter((invoice) => invoice.invoiceType !== "ADVANCE_INVOICE");
  const standardInvoiceIds = new Set(standardInvoices.map((invoice) => invoice.id));
  const normalInvoiceTotalPaise = standardInvoices.reduce((total, invoice) => {
    return total + (invoice.invoiceType === "CREDIT" ? -invoice.totalPaise : invoice.totalPaise);
  }, 0);
  const invoiceOutstandingPaise = standardInvoices.reduce((total, invoice) => {
    return total + (invoice.invoiceType === "CREDIT" ? 0 : invoice.balancePaise);
  }, 0);

  const relatedPayments = input.payments.filter((payment) => {
    if (payment.advanceId) return advanceIds.has(payment.advanceId);
    return payment.projectId === input.projectId || Boolean(payment.invoiceId && input.invoices.some((invoice) => invoice.id === payment.invoiceId));
  });
  const directReceivedPaise = relatedPayments.reduce((total, payment) => {
    return total + (!payment.advanceId && ((payment.invoiceId && standardInvoiceIds.has(payment.invoiceId)) || (payment.projectId === input.projectId && !payment.invoiceId)) ? payment.amountPaise : 0);
  }, 0);
  const advanceReceivedPaise = input.advances.reduce((total, advance) => total + advance.receivedPaise, 0);
  const cashRefundPaise = input.refunds.reduce((total, refund) => {
    const invoiceRefund = invoiceById.has(refund.invoiceId);
    return total + (refund.status === "PROCESSED" && refund.refundMode !== "CREDIT_NOTE" && invoiceRefund ? refund.refundAmountPaise : 0);
  }, 0);
  const receivedPaise = Math.max(0, directReceivedPaise + advanceReceivedPaise - cashRefundPaise);
  const appliedAdvancePaise = input.allocations.reduce((total, allocation) => {
    return total + (allocation.invoiceProjectId === input.projectId ? allocation.amountPaise : 0);
  }, 0);
  const allocatedOutsideProjectPaise = input.allocations.reduce((total, allocation) => {
    return total + (allocation.invoiceProjectId !== input.projectId ? allocation.amountPaise : 0);
  }, 0);
  const allocatedAdvancePaise = input.allocations.reduce((total, allocation) => total + allocation.amountPaise, 0);
  const unappliedAdvancePaise = Math.max(0, advanceReceivedPaise - allocatedAdvancePaise);
  const remainingProjectPaise = Math.max(0, input.contractValuePaise - receivedPaise);
  const fullyReconciled = input.contractValuePaise > 0 && remainingProjectPaise === 0 && invoiceOutstandingPaise === 0 && unappliedAdvancePaise === 0 && allocatedOutsideProjectPaise === 0;
  const paymentStatus = receivedPaise <= 0
    ? "UNPAID"
    : remainingProjectPaise === 0
      ? "FULLY_PAID"
      : advanceReceivedPaise > 0 && directReceivedPaise === 0
        ? "ADVANCE_RECEIVED"
        : "PARTIALLY_PAID";

  return {
    normalInvoiceTotalPaise,
    invoiceOutstandingPaise,
    directReceivedPaise,
    advanceReceivedPaise,
    cashRefundPaise,
    receivedPaise,
    appliedAdvancePaise,
    allocatedOutsideProjectPaise,
    allocatedAdvancePaise,
    unappliedAdvancePaise,
    remainingProjectPaise,
    paymentStatus,
    fullyReconciled,
  } as const;
}
