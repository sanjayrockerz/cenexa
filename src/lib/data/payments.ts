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
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string
): Promise<PaymentEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("payments")
    .select("*")
    .is("reversed_at", null)
    .order("created_at", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }
  if (customerId) query = query.eq("customer_id", customerId);

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch payments: ${error.message}`);
  }

  const paymentRows = (rows || []) as Record<string, unknown>[];
  const paymentIds = paymentRows.map((row) => String(row.id));
  const customerIds = [...new Set(paymentRows.map((row) => String(row.customer_id)))];
  const invoiceIds = [...new Set(paymentRows.map((row) => row.invoice_id ? String(row.invoice_id) : "").filter(Boolean))];
  const [{ data: cusRows }, { data: invRows }, { data: advanceLinks, error: advanceLinkError }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name").in("id", customerIds) : Promise.resolve({ data: [] }),
    invoiceIds.length ? supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds) : Promise.resolve({ data: [] }),
    paymentIds.length ? supabase.from("advance_instalments").select("payment_id, advance_id").in("payment_id", paymentIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (advanceLinkError) throw new Error(`Failed to load advance receipt links: ${advanceLinkError.message}`);
  const advanceIds = [...new Set((advanceLinks || []).map((row) => String(row.advance_id)))];
  const { data: advances, error: advancesError } = advanceIds.length
    ? await supabase.from("advance_orders").select("id, advance_number").in("id", advanceIds)
    : { data: [], error: null };
  if (advancesError) throw new Error(`Failed to load advance receipt references: ${advancesError.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );
  const advanceMap = new Map<string, string>(((advances || []) as { id: string; advance_number: string }[]).map((row) => [row.id, row.advance_number]));
  const advanceByPayment = new Map<string, string>(((advanceLinks || []) as { payment_id: string; advance_id: string }[]).map((row) => [row.payment_id, row.advance_id]));

  return paymentRows.map((r) => ({
    id: String(r.id),
    paymentNumber: String(r.payment_number),
    invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
    invoiceNumber: r.invoice_id ? invMap.get(String(r.invoice_id)) : undefined,
    advanceId: advanceByPayment.get(String(r.id)),
    advanceNumber: advanceByPayment.get(String(r.id)) ? advanceMap.get(advanceByPayment.get(String(r.id))!) : undefined,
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

  const payments = await getPayments(undefined, parsed.customerId);
  const payment = payments.find((p) => p.id === String(paymentId));
  if (!payment) throw new Error("Payment was committed but could not be retrieved.");
  return payment;
}
