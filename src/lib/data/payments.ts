"use server";

import { z } from "zod";
import type { PaymentEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

const recordPaymentSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]).optional(),
  amountPaise: z.number().int().positive("Payment amount must be greater than zero"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  paymentDate: z.string().min(1),
  referenceNote: z.string().optional(),
  allocationType: z.string().optional(),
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

  const paymentNumber = await generateNextCode(supabase, "payments", "payment_number", "PAY-");

  if (!parsed.invoiceId) {
    if (!parsed.customerId) {
      throw new Error("Either an Invoice ID or a Customer ID is required to record a payment.");
    }
    const { data: payData, error: payErr } = await supabase
      .from("payments")
      .insert({
        payment_number: paymentNumber,
        invoice_id: null,
        customer_id: parsed.customerId,
        business_division: parsed.businessDivision || "WEB_DEV",
        amount_paise: parsed.amountPaise,
        payment_mode: parsed.paymentMode,
        payment_date: parsed.paymentDate,
        reference_note: parsed.referenceNote || null,
        allocation_type: parsed.allocationType || "ON_ACCOUNT",
      } as never)
      .select("*")
      .single();

    if (payErr || !payData) {
      throw new Error(`Failed to record payment: ${payErr?.message || "Unknown error"}`);
    }
    await recordAudit({
      action: "RECORD_PAYMENT",
      entityType: "PAYMENT",
      entityId: String((payData as { id: string }).id),
      metadata: { paymentNumber, amountPaise: parsed.amountPaise },
    });
    const payments = await getPayments();
    return payments.find((p) => p.id === String((payData as { id: string }).id))!;
  }

  const { data: invData, error: invErr } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", parsed.invoiceId)
    .maybeSingle();

  if (invErr || !invData) {
    throw new Error("Target invoice not found.");
  }

  const inv = invData as Record<string, unknown>;
  const invStatus = String(inv.status);
  if (invStatus === "DRAFT" || invStatus === "CANCELLED" || invStatus === "REFUNDED") {
    throw new Error(`Cannot record payment against a ${invStatus} invoice.`);
  }

  const currentBalance = Number(inv.balance_paise || 0);
  if (parsed.amountPaise > currentBalance) {
    throw new Error(
      `Overpayment blocked: payment (${parsed.amountPaise} paise) exceeds remaining balance (${currentBalance} paise).`
    );
  }

  const { data: payData, error: payErr } = await supabase
    .from("payments")
    .insert({
      payment_number: paymentNumber,
      invoice_id: parsed.invoiceId,
      customer_id: String(inv.customer_id),
      business_division: String(inv.business_division),
      amount_paise: parsed.amountPaise,
      payment_mode: parsed.paymentMode,
      payment_date: parsed.paymentDate,
      reference_note: parsed.referenceNote || null,
      allocation_type: parsed.allocationType || "DIRECT_INVOICE",
    } as never)
    .select("*")
    .single();

  if (payErr || !payData) {
    throw new Error(`Failed to record payment: ${payErr?.message || "Unknown error"}`);
  }

  const newPaid = Number(inv.paid_paise || 0) + parsed.amountPaise;
  const newBalance = Math.max(0, Number(inv.total_paise || 0) - newPaid);
  const nextStatus = newBalance === 0 ? "PAID" : "PART_PAID";

  const { error: updErr } = await supabase
    .from("invoices")
    .update({
      paid_paise: newPaid,
      balance_paise: newBalance,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", parsed.invoiceId);

  if (updErr) {
    throw new Error(`Payment recorded but failed to update invoice balance: ${updErr.message}`);
  }

  await recordAudit({
    action: "RECORD_PAYMENT",
    entityType: "PAYMENT",
    entityId: String((payData as { id: string }).id),
    metadata: {
      paymentNumber,
      invoiceId: parsed.invoiceId,
      amountPaise: parsed.amountPaise,
      nextStatus,
    },
  });

  const payments = await getPayments();
  return payments.find((p) => p.id === String((payData as { id: string }).id))!;
}
