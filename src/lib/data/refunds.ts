"use server";

import { z } from "zod";
import type { RefundEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

const createRefundSchema = z
  .object({
    invoiceId: z.string().min(1, "Invoice ID is required"),
    paymentId: z.string().optional(),
    amountPaise: z.number().int().positive("Refund amount must be positive").optional(),
    refundAmountPaise: z.number().int().positive("Refund amount must be positive").optional(),
    refundMode: z.enum(["CASH", "BANK_TRANSFER", "UPI", "CARD", "CREDIT_NOTE"]),
    reason: z.string().min(3, "Refund reason is required"),
    refundDate: z.string().optional(),
  })
  .refine((v) => Boolean(v.amountPaise || v.refundAmountPaise), {
    message: "Refund amount must be positive",
  });

export type CreateRefundInput = z.infer<typeof createRefundSchema>;

export async function getRefunds(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<RefundEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("refunds").select("*").order("created_at", { ascending: false });
  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }

  const [{ data: rows, error }, { data: cusRows }, { data: invRows }] = await Promise.all([
    query,
    supabase.from("customers").select("id, company_name"),
    supabase.from("invoices").select("id, invoice_number"),
  ]);

  if (error) throw new Error(`Failed to fetch refunds: ${error.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    refundNumber: String(r.refund_number),
    invoiceId: String(r.invoice_id),
    invoiceNumber: invMap.get(String(r.invoice_id)) || "Unknown",
    customerId: String(r.customer_id),
    customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
    businessDivision: String(r.business_division) as RefundEntity["businessDivision"],
    refundAmountPaise: Number(r.refund_amount_paise || 0),
    refundMode: String(r.refund_mode) as RefundEntity["refundMode"],
    reason: String(r.reason),
    status: "PROCESSED",
    processedAt: String(r.processed_at || r.created_at),
    createdAt: String(r.created_at),
  }));
}

export async function createRefund(input: CreateRefundInput): Promise<RefundEntity> {
  const parsed = createRefundSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const refundAmt = parsed.amountPaise ?? parsed.refundAmountPaise ?? 0;
  const { data: refundId, error } = await supabase.rpc("process_refund_atomic", {
    p_invoice_id: parsed.invoiceId,
    p_amount_paise: refundAmt,
    p_refund_mode: parsed.refundMode,
    p_reason: parsed.reason,
    p_payment_id: parsed.paymentId || null,
  } as never);
  if (error || !refundId) throw new Error(error?.message || "Failed to process refund.");

  await recordAudit({
    action: "PROCESS_REFUND",
    entityType: "REFUND",
    entityId: String(refundId),
    metadata: { amountPaise: refundAmt, refundMode: parsed.refundMode, paymentId: parsed.paymentId || null },
  });

  const all = await getRefunds();
  return all.find((r) => r.id === String(refundId))!;
}

export async function createAdvanceRefund(input: {
  advanceOrderId: string;
  refundAmountPaise: number;
  refundMode: "CASH" | "BANK_TRANSFER" | "UPI" | "CARD" | "CREDIT_NOTE";
  reason: string;
}): Promise<RefundEntity> {
  const { supabase } = await requireAdminSession();
  if (!input.reason || input.reason.trim().length < 3) throw new Error("Refund reason is required.");
  const { data: refundId, error } = await supabase.rpc("process_advance_refund_atomic", {
    p_advance_id: input.advanceOrderId,
    p_amount_paise: input.refundAmountPaise,
    p_refund_mode: input.refundMode,
    p_reason: input.reason.trim(),
  } as never);
  if (error || !refundId) throw new Error(error?.message || "Failed to process advance refund.");

  await recordAudit({
    action: "PROCESS_ADVANCE_REFUND",
    entityType: "REFUND",
    entityId: String(refundId),
    metadata: { advanceOrderId: input.advanceOrderId, amountPaise: input.refundAmountPaise },
  });

  const all = await getRefunds();
  return all.find((r) => r.id === String(refundId))!;
}

export async function reversePaymentEntry(input: {
  paymentId: string;
  reason: string;
}): Promise<void> {
  const { supabase } = await requireAdminSession();
  if (!input.reason || input.reason.trim().length < 3) throw new Error("Reversal reason is required.");
  const { error } = await supabase.rpc("reverse_payment_atomic", {
    p_payment_id: input.paymentId,
    p_reason: input.reason.trim(),
  } as never);
  if (error) throw new Error(error.message);

  await recordAudit({
    action: "REVERSE_PAYMENT",
    entityType: "PAYMENT",
    entityId: input.paymentId,
    metadata: { reason: input.reason.trim() },
  });
}
