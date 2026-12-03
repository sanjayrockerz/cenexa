"use server";

import { z } from "zod";
import type { PaymentEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

const recordPaymentSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]).optional(),
  amountPaise: z.number().int().positive("Payment amount must be greater than zero"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  paymentDate: z.string().min(1),
  referenceNote: z.string().optional(),
  allocationType: z.string().optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export async function getPayments(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<PaymentEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("payments")
    .select("*")
    .order("created_at", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }

  const [{ data: rows, error }, { data: cusRows }, { data: invRows }] = await Promise.all([
    query,
    supabase.from("customers").select("id, company_name"),
    supabase.from("invoices").select("id, invoice_number"),
  ]);

  if (error) {
    throw new Error(`Failed to fetch payments: ${error.message}`);
  }

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    paymentNumber: String(r.payment_number),
    invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
    invoiceNumber: r.invoice_id ? invMap.get(String(r.invoice_id)) : undefined,
    customerId: String(r.customer_id),
    customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
    businessDivision: String(r.business_division) as PaymentEntity["businessDivision"],
    amountPaise: Number(r.amount_paise || 0),
    paymentMode: String(r.payment_mode) as PaymentEntity["paymentMode"],
    paymentDate: String(r.payment_date),
    referenceNote: r.reference_note ? String(r.reference_note) : undefined,
    allocationType: String(r.allocation_type) as PaymentEntity["allocationType"],
    createdAt: String(r.created_at),
  }));
}

export async function recordPayment(input: RecordPaymentInput): Promise<PaymentEntity> {
  const parsed = recordPaymentSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const { data: paymentId, error } = await supabase.rpc("record_payment_atomic", {
    p_invoice_id: parsed.invoiceId || null,
    p_customer_id: parsed.customerId || null,
    p_business_division: parsed.businessDivision || null,
    p_amount_paise: parsed.amountPaise,
    p_payment_mode: parsed.paymentMode,
    p_payment_date: parsed.paymentDate,
    p_reference_note: parsed.referenceNote || null,
    p_allocation_type: parsed.allocationType || (parsed.invoiceId ? "DIRECT_INVOICE" : "ON_ACCOUNT"),
    p_idempotency_key: parsed.idempotencyKey || null,
  } as never);
  if (error || !paymentId) throw new Error(`Failed to record payment: ${error?.message || "Unknown error"}`);

  await recordAudit({
    action: "RECORD_PAYMENT",
    entityType: "PAYMENT",
    entityId: String(paymentId),
    metadata: {
      invoiceId: parsed.invoiceId,
      amountPaise: parsed.amountPaise,
      idempotencyKey: parsed.idempotencyKey,
    },
  });

  const payments = await getPayments();
  const payment = payments.find((p) => p.id === String(paymentId));
  if (!payment) throw new Error("Payment was committed but could not be retrieved.");
  return payment;
}
