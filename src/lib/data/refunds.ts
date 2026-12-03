"use server";

import { z } from "zod";
import type { RefundEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

const createRefundSchema = z
  .object({
    invoiceId: z.string().min(1, "Invoice ID is required"),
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
    refundAmountPaise: Number(r.amount_paise || 0),
    refundMode: String(r.refund_mode) as RefundEntity["refundMode"],
    reason: String(r.reason),
    status: "PROCESSED",
    processedAt: String(r.refund_date || r.created_at),
    createdAt: String(r.created_at),
  }));
}

export async function createRefund(input: CreateRefundInput): Promise<RefundEntity> {
  const parsed = createRefundSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const { data: invData } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", parsed.invoiceId)
    .maybeSingle();

  if (!invData) throw new Error("Target invoice not found.");
  const inv = invData as Record<string, unknown>;
  const refundAmt = parsed.amountPaise ?? parsed.refundAmountPaise ?? 0;
  const paidPaise = Number(inv.paid_paise || 0);
  if (refundAmt > paidPaise) {
    throw new Error("Refund blocked: amount exceeds total paid on this invoice.");
  }

  const refundNumber = await generateNextCode(supabase, "refunds", "refund_number", "RFD-");
  const refundDate = parsed.refundDate || new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("refunds")
    .insert({
      refund_number: refundNumber,
      invoice_id: parsed.invoiceId,
      customer_id: String(inv.customer_id),
      business_division: String(inv.business_division),
      amount_paise: refundAmt,
      refund_mode: parsed.refundMode,
      reason: parsed.reason,
      refund_date: refundDate,
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to process refund.");

  const newPaid = Math.max(0, paidPaise - refundAmt);
  const newBalance = Math.max(0, Number(inv.total_paise || 0) - newPaid);
  const nextStatus = newPaid === 0 ? "REFUNDED" : "PART_PAID";

  await supabase
    .from("invoices")
    .update({
      paid_paise: newPaid,
      balance_paise: newBalance,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", parsed.invoiceId);

  const id = String((data as { id: string }).id);
  await recordAudit({
    action: "PROCESS_REFUND",
    entityType: "REFUND",
    entityId: id,
    metadata: { refundNumber, amountPaise: parsed.amountPaise },
  });

  const all = await getRefunds();
  return all.find((r) => r.id === id)!;
}
