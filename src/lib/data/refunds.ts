import { z } from "zod";
import { RefundEntity } from "@/types/admin";
import { INITIAL_REFUNDS, INITIAL_INVOICES } from "./master-data-fixtures";
import { recordAudit } from "./audit";

const inMemoryRefunds: RefundEntity[] = [...INITIAL_REFUNDS];
let nextRefundCode = 2;

export const createRefundSchema = z.object({
  invoiceId: z.string().min(1, "Invoice is required"),
  refundAmountPaise: z.number().int().min(1, "Refund amount must be positive"),
  refundMode: z.enum(["CASH", "BANK_TRANSFER", "UPI", "CARD", "CREDIT_NOTE"]),
  reason: z.string().min(3, "Reason is required"),
});

export type CreateRefundInput = z.infer<typeof createRefundSchema>;

export async function getRefunds(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<RefundEntity[]> {
  let list = [...inMemoryRefunds];
  if (division && division !== "COMBINED") {
    list = list.filter((r) => r.businessDivision === division);
  }
  return list;
}

export async function createRefund(input: CreateRefundInput, actorEmail = "admin@cenexa.com"): Promise<RefundEntity> {
  const validated = createRefundSchema.parse(input);

  const invoice = INITIAL_INVOICES.find((i) => i.id === validated.invoiceId || i.invoiceNumber === validated.invoiceId);
  const refCode = `REF-${String(nextRefundCode++).padStart(4, "0")}`;

  const newRefund: RefundEntity = {
    id: `ref-${Date.now()}`,
    refundNumber: refCode,
    invoiceId: invoice?.id || validated.invoiceId,
    invoiceNumber: invoice?.invoiceNumber || "INV-XXXX",
    customerId: invoice?.customerId || "cus-unknown",
    customerName: invoice?.customerName || "Customer",
    businessDivision: invoice?.businessDivision || "WEB_DEV",
    refundAmountPaise: validated.refundAmountPaise,
    refundMode: validated.refundMode,
    reason: validated.reason,
    status: "PROCESSED",
    processedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  inMemoryRefunds.unshift(newRefund);

  await recordAudit({
    action: "ISSUE_REFUND",
    entityType: "REFUND",
    entityId: newRefund.id,
    metadata: {
      refundNumber: newRefund.refundNumber,
      invoiceNumber: newRefund.invoiceNumber,
      refundAmountPaise: newRefund.refundAmountPaise,
      reason: newRefund.reason,
    },
  });

  return newRefund;
}
