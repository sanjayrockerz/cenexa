import { z } from "zod";
import { PaymentEntity } from "@/types/admin";
import { INITIAL_PAYMENTS, INITIAL_CUSTOMERS } from "./master-data-fixtures";
import { recordAudit } from "./audit";

const inMemoryPayments: PaymentEntity[] = [...INITIAL_PAYMENTS];
let nextPaymentCode = 7;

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
  let list = [...inMemoryPayments];
  if (division && division !== "COMBINED") {
    list = list.filter((p) => p.businessDivision === division);
  }
  return list;
}

export async function recordPayment(input: RecordPaymentInput, actorEmail = "admin@cenexa.com"): Promise<PaymentEntity> {
  const validated = recordPaymentSchema.parse(input);

  const customer = INITIAL_CUSTOMERS.find((c) => c.id === validated.customerId);
  const payCode = `PAY-${String(nextPaymentCode++).padStart(4, "0")}`;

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

  inMemoryPayments.unshift(newPayment);

  await recordAudit({
    action: "RECORD_PAYMENT",
    entityType: "PAYMENT",
    entityId: newPayment.id,
    metadata: {
      paymentNumber: newPayment.paymentNumber,
      amountPaise: newPayment.amountPaise,
      paymentMode: newPayment.paymentMode,
      allocationType: newPayment.allocationType,
    },
  });

  return newPayment;
}
