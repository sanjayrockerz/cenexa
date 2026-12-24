"use server";

import { z } from "zod";
import type { RefundEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";
import { validatedRefundStatus } from "@/lib/admin-controls/refund-status";

const createRefundSchema = z
  .object({
    invoiceId: z.string().min(1, "Invoice ID is required"),
    paymentId: z.string().optional(),
    amountPaise: z.number().int().positive("Refund amount must be positive").optional(),
    refundAmountPaise: z.number().int().positive("Refund amount must be positive").optional(),
    refundMode: z.enum(["CASH", "BANK_TRANSFER", "CREDIT_NOTE"]),
    reason: z.string().min(3, "Refund reason is required"),
    refundDate: z.string().optional(),
    idempotencyKey: z.string().uuid(),
  })
  .refine((v) => Boolean(v.amountPaise || v.refundAmountPaise), {
    message: "Refund amount must be positive",
  })
  .refine((v) => v.reason.trim().length >= 3, { message: "Refund reason is required" });

const createAdvanceRefundSchema = z.object({
  advanceOrderId: z.string().uuid(),
  refundAmountPaise: z.number().int().positive(),
  refundMode: z.enum(["CASH", "BANK_TRANSFER", "CREDIT_NOTE"]),
  reason: z.string().trim().min(3),
  idempotencyKey: z.string().uuid(),
});

export type CreateRefundInput = z.infer<typeof createRefundSchema>;

const refundListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  customerId: z.string().uuid().optional(),
  status: z.enum(["ALL", "PROCESSED", "CANCELLED"]).optional(),
  mode: z.enum(["ALL", "BANK_TRANSFER", "CASH", "CREDIT_NOTE"]).optional(),
  query: z.string().max(200).optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type RefundListOptions = z.infer<typeof refundListSchema>;

export async function getRefundPage(input: RefundListOptions = {}): Promise<{ refunds: RefundEntity[]; total: number; totalPages: number }> {
  const options = refundListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { refunds: [], total: 0, totalPages: 1 };
  let customerIds: string[] = [], invoiceIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, invoices] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("invoices").select("id").ilike("invoice_number", pattern).limit(201),
    ]);
    if (customers.error || invoices.error) throw new Error("Unable to search refund customers or invoices.");
    if ((customers.data?.length || 0) > 200 || (invoices.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    customerIds = (customers.data || []).map((row) => String(row.id));
    invoiceIds = (invoices.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("refunds").select("*", { count: "exact" }).order("processed_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.customerId) query = query.eq("customer_id", options.customerId);
  if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (options.mode === "BANK_TRANSFER") query = query.in("refund_mode", ["BANK_TRANSFER", "UPI", "UPI_QR"]);
  else if (options.mode && options.mode !== "ALL") query = query.eq("refund_mode", options.mode);
  if (bounds.from) query = query.gte("processed_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("processed_at", bounds.toExclusive);
  if (search) {
    const clauses = [`refund_number.ilike.%${search}%`, `reason.ilike.%${search}%`];
    if (customerIds.length) clauses.push(`customer_id.in.(${customerIds.join(",")})`);
    if (invoiceIds.length) clauses.push(`invoice_id.in.(${invoiceIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch refunds: ${error.message}`);
  const total = count ?? 0;
  return { refunds: await mapRefundRows(supabase, (data || []) as Record<string, unknown>[]), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getRefundsForExport(input: RefundListOptions = {}): Promise<RefundEntity[]> {
  const first = await getRefundPage({ ...input, page: 1, limit: 200 });
  const rows = [...first.refunds];
  for (let page = 2; page <= first.totalPages; page += 1) rows.push(...(await getRefundPage({ ...input, page, limit: 200 })).refunds);
  return rows;
}

export async function getRefunds(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string
): Promise<RefundEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("refunds").select("*").order("created_at", { ascending: false });
  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }
  if (customerId) query = query.eq("customer_id", customerId);

  const { data: rows, error } = await query;
  if (error) throw new Error(`Failed to fetch refunds: ${error.message}`);

  return mapRefundRows(supabase, (rows || []) as Record<string, unknown>[]);
}

async function mapRefundRows(supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"], refundRows: Record<string, unknown>[]): Promise<RefundEntity[]> {
  const customerIds = [...new Set(refundRows.map((row) => String(row.customer_id)))];
  const invoiceIds = [...new Set(refundRows.map((row) => row.invoice_id ? String(row.invoice_id) : "").filter(Boolean))];
  const [{ data: cusRows, error: customerError }, { data: invRows, error: invoiceError }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name").in("id", customerIds) : Promise.resolve({ data: [], error: null }),
    invoiceIds.length ? supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (customerError || invoiceError) throw new Error("Unable to load refund customer or invoice details.");

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );

  return refundRows.map((r) => {
    return {
    id: String(r.id),
    refundNumber: String(r.refund_number),
    invoiceId: r.invoice_id ? String(r.invoice_id) : "",
    advanceId: r.advance_order_id ? String(r.advance_order_id) : undefined,
    invoiceNumber: r.invoice_id ? invMap.get(String(r.invoice_id)) || "Unknown" : "Advance refund",
    customerId: String(r.customer_id),
    customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
    businessDivision: String(r.business_division) as RefundEntity["businessDivision"],
    refundAmountPaise: Number(r.refund_amount_paise || 0),
    refundMode: String(r.refund_mode) as RefundEntity["refundMode"],
    reason: String(r.reason),
    status: validatedRefundStatus(r.status),
    processedAt: String(r.processed_at || r.created_at),
    createdAt: String(r.created_at),
    };
  });
}

export async function createRefund(input: CreateRefundInput): Promise<RefundEntity> {
  const parsed = createRefundSchema.parse(input);
  const { session, supabase } = await requireAdminSession();

  const refundAmt = parsed.amountPaise ?? parsed.refundAmountPaise ?? 0;
  const { data, error } = await supabase.rpc("process_refund_idempotent", {
    p_invoice_id: parsed.invoiceId,
    p_amount_paise: refundAmt,
    p_refund_mode: parsed.refundMode,
    p_reason: parsed.reason.trim(),
    p_payment_id: parsed.paymentId || null,
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.idempotencyKey,
  } as never);
  const result = data as { refund_id?: string; replayed?: boolean } | null;
  if (error || !result?.refund_id) throw new Error(error?.message || "Failed to process refund.");
  return getRefundById(supabase, result.refund_id);
}

export async function createAdvanceRefund(input: {
  advanceOrderId: string;
  refundAmountPaise: number;
  refundMode: "CASH" | "BANK_TRANSFER" | "CREDIT_NOTE";
  reason: string;
  idempotencyKey: string;
}): Promise<RefundEntity> {
  const parsed = createAdvanceRefundSchema.parse(input);
  const { session, supabase } = await requireAdminSession();
  const { data, error } = await supabase.rpc("process_advance_refund_idempotent", {
    p_advance_id: parsed.advanceOrderId,
    p_amount_paise: parsed.refundAmountPaise,
    p_refund_mode: parsed.refundMode,
    p_reason: parsed.reason,
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.idempotencyKey,
  } as never);
  const result = data as { refund_id?: string; replayed?: boolean } | null;
  if (error || !result?.refund_id) throw new Error(error?.message || "Failed to process advance refund.");
  return getRefundById(supabase, result.refund_id);
}

async function getRefundById(supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"], id: string): Promise<RefundEntity> {
  const { data, error } = await supabase.from("refunds").select("*").eq("id", id).maybeSingle();
  if (error || !data) throw new Error(error?.message || "Refund was recorded, but its saved record could not be loaded. Retry the same request to recover it.");
  const rows = await mapRefundRows(supabase, [data as Record<string, unknown>]);
  if (!rows[0]) throw new Error("Refund was recorded, but its saved record could not be loaded. Retry the same request to recover it.");
  return rows[0];
}

export async function reversePaymentEntry(input: {
  paymentId: string;
  reason: string;
}): Promise<void> {
  const { supabase } = await requireAdminSession();
  if (!input.reason || input.reason.trim().length < 12) throw new Error("Please enter a clear reversal reason (at least 12 characters).");
  const { error } = await supabase.rpc("reverse_payment_atomic", {
    p_payment_id: input.paymentId,
    p_reason: input.reason.trim(),
  } as never);
  if (error) throw new Error(error.message);

}
