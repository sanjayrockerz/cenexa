import { z } from "zod";
import { PaymentEntity } from "@/types/admin";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

export const recordPaymentSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().min(1, "Customer is required"),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  amountPaise: z.number().int().min(1, "Amount must be greater than zero"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  paymentDate: z.string().min(1, "Payment date is required"),
  referenceNote: z.string().optional(),
  allocationType: z.enum([
    "DIRECT_INVOICE",
    "ADVANCE_DEPOSIT",
    "ADVANCE_SETTLEMENT",
    "CREDIT_INSTALLMENT",
    "EMI_INSTALLMENT",
  ]),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export async function getPayments(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<PaymentEntity[]> {
  const db = getDb();
  let list = [...db.payments];
  if (division && division !== "COMBINED") {
    list = list.filter((p) => p.businessDivision === division);
  }
  return list;
}

export async function recordPayment(input: RecordPaymentInput, actorEmail = "admin@cenexa.com"): Promise<PaymentEntity> {
  const validated = recordPaymentSchema.parse(input);
  const db = getDb();

  const customer = db.customers.find((c) => c.id === validated.customerId || c.code === validated.customerId);
  const payCode = `PAY-${String(db.meta.paymentSeq++).padStart(4, "0")}`;

  const newPayment: PaymentEntity = {
    id: `pay-${Date.now()}`,
    paymentNumber: payCode,
    invoiceId: validated.invoiceId,
    customerId: validated.customerId,
    customerName: customer?.companyName || "Client Business",
    businessDivision: validated.businessDivision,
    amountPaise: validated.amountPaise,
    paymentMode: validated.paymentMode,
    paymentDate: validated.paymentDate,
    referenceNote: validated.referenceNote,
    allocationType: validated.allocationType,
    createdAt: new Date().toISOString(),
  };

  db.payments.unshift(newPayment);

  // If allocated to an invoice, atomically update invoice balance & status
  if (validated.invoiceId) {
    const inv = db.invoices.find((i) => i.id === validated.invoiceId || i.invoiceNumber === validated.invoiceId);
    if (inv) {
      inv.paidPaise += validated.amountPaise;
      inv.balancePaise = Math.max(0, inv.totalPaise - inv.paidPaise);
      inv.status = inv.balancePaise === 0 ? "PAID" : "PART_PAID";
      inv.splitDetails = [
        ...(inv.splitDetails || []),
        {
          mode: validated.paymentMode,
          amountPaise: validated.amountPaise,
          reference: validated.referenceNote,
        },
      ];
      inv.updatedAt = new Date().toISOString();
    }
  }

  saveDb(db);

  await recordAudit({
    action: "RECORD_PAYMENT",
    entityType: "PAYMENT",
    entityId: newPayment.id,
    metadata: {
      paymentNumber: newPayment.paymentNumber,
      amountPaise: newPayment.amountPaise,
      paymentMode: newPayment.paymentMode,
      allocationType: newPayment.allocationType,
      invoiceId: newPayment.invoiceId,
    },
  });

  return newPayment;
}
