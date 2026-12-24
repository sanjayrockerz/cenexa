"use server";

import { z } from "zod";
import type { PaymentEntity } from "@/types/admin";
import { requireAdminSession, requireAdminRpcSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

const recordPaymentSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]).optional(),
  amountPaise: z.number().int().positive("Payment amount must be greater than zero"),
  paymentMode: z.enum(["CASH", "BANK_TRANSFER"]),
  paymentDate: z.string().min(1),
  referenceNote: z.string().optional(),
  allocationType: z.string().optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

const projectPaymentSchema = z.object({
  projectId: z.string().uuid(), customerId: z.string().uuid(), invoiceId: z.string().uuid().optional(),
  paymentType: z.enum(["ADVANCE", "SETTLEMENT"]), amountPaise: z.number().int().positive(),
  paymentMode: z.enum(["CASH", "BANK_TRANSFER"]), paymentDate: z.iso.date(),
  referenceNote: z.string().max(500).optional(), idempotencyKey: z.string().min(8).max(120),
});
export type ProjectPaymentInput = z.input<typeof projectPaymentSchema>;

export async function recordProjectPayment(input: ProjectPaymentInput): Promise<string> {
  const parsed = projectPaymentSchema.parse(input);
  const { rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("record_project_payment_atomic", {
    p_project_id: parsed.projectId, p_customer_id: parsed.customerId, p_invoice_id: parsed.invoiceId || null,
    p_payment_type: parsed.paymentType, p_amount_paise: parsed.amountPaise, p_payment_mode: parsed.paymentMode,
    p_payment_date: parsed.paymentDate, p_reference_note: parsed.referenceNote || null,
    p_idempotency_key: parsed.idempotencyKey,
  } as never);
  if (error || !data) throw new Error(error?.message || "Could not record project payment.");
  return String(data);
}

const editPaymentSchema = z.object({
  paymentId: z.string().uuid(), amountPaise: z.number().int().positive(),
  paymentMode: z.enum(["CASH", "BANK_TRANSFER"]), paymentDate: z.iso.date(),
  referenceNote: z.string().max(500).optional(), reason: z.string().trim().min(12),
});
export type EditPaymentInput = z.input<typeof editPaymentSchema>;
export async function editPayment(input: EditPaymentInput): Promise<void> {
  const parsed = editPaymentSchema.parse(input);
  const { rpcSupabase } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("edit_payment_atomic", {
    p_payment_id: parsed.paymentId, p_amount_paise: parsed.amountPaise,
    p_payment_mode: parsed.paymentMode, p_payment_date: parsed.paymentDate,
    p_reference_note: parsed.referenceNote || null, p_reason: parsed.reason,
  } as never);
  if (error) throw new Error(error.message);
}

export async function cancelPayment(paymentId: string, reason: string): Promise<void> {
  const id = z.string().uuid().parse(paymentId);
  const explanation = z.string().trim().min(12).max(500).parse(reason);
  const { rpcSupabase } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("reverse_payment_atomic", {
    p_payment_id: id, p_reason: explanation,
  } as never);
  if (error) throw new Error(error.message);
}

const invoiceSchedulePaymentSchema = z.object({
  scheduleType: z.enum(["ADVANCE", "EMI"]),
  parentId: z.string().uuid(),
  instalmentId: z.string().uuid(),
  amountPaise: z.number().int().positive(),
  paymentMode: z.enum(["BANK_TRANSFER", "CASH"]),
  paymentDate: z.string().min(1),
  referenceNote: z.string().max(200).optional(),
  idempotencyKey: z.string().uuid(),
});

export async function recordInvoiceSchedulePayment(input: z.input<typeof invoiceSchedulePaymentSchema>): Promise<string> {
  const parsed = invoiceSchedulePaymentSchema.parse(input);
  const { session, rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("record_invoice_schedule_payment_atomic", {
    p_schedule_type: parsed.scheduleType,
    p_parent_id: parsed.parentId,
    p_instalment_id: parsed.instalmentId,
    p_amount_paise: parsed.amountPaise,
    p_payment_mode: parsed.paymentMode,
    p_payment_date: parsed.paymentDate,
    p_reference_note: parsed.referenceNote || null,
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.idempotencyKey,
  } as never);
  if (error || !data) throw new Error(error?.message || "Failed to record the scheduled payment.");
  return String(data);
}

const paymentListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  customerId: z.string().uuid().optional(),
  method: z.enum(["ALL", "BANK_TRANSFER", "CASH"]).optional(),
  query: z.string().max(200).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(),
  limit: z.number().int().min(1).max(200).optional(),
});
export type PaymentListOptions = z.infer<typeof paymentListSchema>;

export async function getPaymentsPage(input: PaymentListOptions = {}): Promise<{ payments: PaymentEntity[]; total: number; totalPages: number }> {
  const options = paymentListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1;
  const limit = options.limit || 20;
  const originalSearch = (options.query || "").trim();
  const search = originalSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (originalSearch && !search) return { payments: [], total: 0, totalPages: 1 };

  let customerMatches: string[] = [];
  let invoiceMatches: string[] = [];
  let paymentMatches: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, invoices, advances] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("invoices").select("id").ilike("invoice_number", pattern).limit(201),
      supabase.from("advance_orders").select("id").ilike("advance_number", pattern).limit(201),
    ]);
    if (customers.error || invoices.error || advances.error) throw new Error("Could not search related payment records.");
    if ([customers.data?.length, invoices.data?.length, advances.data?.length].some((count) => (count || 0) > 200)) throw new Error("Search matches too many related records. Enter a more specific term.");
    customerMatches = (customers.data || []).map((row) => String(row.id));
    invoiceMatches = (invoices.data || []).map((row) => String(row.id));
    const advanceIds = (advances.data || []).map((row) => String(row.id));
    if (advanceIds.length) {
      const { data, error } = await supabase.from("advance_instalments").select("payment_id").in("advance_id", advanceIds).limit(201);
      if (error) throw new Error("Could not search advance receipts.");
      if ((data?.length || 0) > 200) throw new Error("Search matches too many related receipts. Enter a more specific term.");
      paymentMatches = (data || []).map((row) => row.payment_id ? String(row.payment_id) : "").filter(Boolean);
    }
  }

  let query = supabase.from("payments").select("*", { count: "exact" }).is("reversed_at", null)
    .order("payment_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.customerId) query = query.eq("customer_id", options.customerId);
  if (options.method === "BANK_TRANSFER") query = query.in("payment_mode", ["BANK_TRANSFER", "UPI", "UPI_QR"]);
  if (options.method === "CASH") query = query.eq("payment_mode", "CASH");
  if (options.dateFrom) query = query.gte("payment_date", options.dateFrom);
  if (options.dateTo) query = query.lte("payment_date", options.dateTo);
  if (search) {
    const clauses = [`payment_number.ilike.%${search}%`, `reference_note.ilike.%${search}%`];
    if (customerMatches.length) clauses.push(`customer_id.in.(${customerMatches.join(",")})`);
    if (invoiceMatches.length) clauses.push(`invoice_id.in.(${invoiceMatches.join(",")})`);
    if (paymentMatches.length) clauses.push(`id.in.(${paymentMatches.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch payments: ${error.message}`);
  const total = count ?? 0;
  return { payments: await mapPaymentRows(supabase, (data || []) as Record<string, unknown>[]), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getPaymentsForExport(input: PaymentListOptions = {}): Promise<PaymentEntity[]> {
  const first = await getPaymentsPage({ ...input, page: 1, limit: 200 });
  const rows = [...first.payments];
  for (let page = 2; page <= first.totalPages; page += 1) rows.push(...(await getPaymentsPage({ ...input, page, limit: 200 })).payments);
  return rows;
}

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

  return mapPaymentRows(supabase, (rows || []) as Record<string, unknown>[]);
}

async function mapPaymentRows(supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"], paymentRows: Record<string, unknown>[]): Promise<PaymentEntity[]> {
  const paymentIds = paymentRows.map((row) => String(row.id));
  const customerIds = [...new Set(paymentRows.map((row) => String(row.customer_id)))];
  const invoiceIds = [...new Set(paymentRows.map((row) => row.invoice_id ? String(row.invoice_id) : "").filter(Boolean))];
  const [{ data: cusRows, error: customerError }, { data: invRows, error: invoiceError }, { data: advanceLinks, error: advanceLinkError }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name, code, phone").in("id", customerIds) : Promise.resolve({ data: [], error: null }),
    invoiceIds.length ? supabase.from("invoices").select("id, invoice_number, project_id").in("id", invoiceIds) : Promise.resolve({ data: [], error: null }),
    paymentIds.length ? supabase.from("advance_instalments").select("payment_id, advance_id").in("payment_id", paymentIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (customerError || invoiceError) throw new Error("Failed to load payment customer or invoice details.");
  if (advanceLinkError) throw new Error(`Failed to load advance receipt links: ${advanceLinkError.message}`);
  const advanceIds = [...new Set((advanceLinks || []).map((row) => String(row.advance_id)))];
  const { data: advances, error: advancesError } = advanceIds.length
    ? await supabase.from("advance_orders").select("id, advance_number, project_id").in("id", advanceIds)
    : { data: [], error: null };
  if (advancesError) throw new Error(`Failed to load advance receipt references: ${advancesError.message}`);

  const cusMap = new Map<string, { company_name: string; code: string; phone: string }>(
    ((cusRows || []) as { id: string; company_name: string; code: string; phone: string }[]).map((c) => [c.id, c])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );
  const invoiceProjectMap = new Map(((invRows || []) as { id: string; project_id?: string }[]).map((row) => [row.id, row.project_id]));
  const advanceProjectMap = new Map(((advances || []) as { id: string; project_id?: string }[]).map((row) => [row.id, row.project_id]));
  const advanceMap = new Map<string, string>(((advances || []) as { id: string; advance_number: string }[]).map((row) => [row.id, row.advance_number]));
  const advanceByPayment = new Map<string, string>(((advanceLinks || []) as { payment_id: string; advance_id: string }[]).map((row) => [row.payment_id, row.advance_id]));
  const projectIds = [...new Set(paymentRows.map((row) => row.project_id ? String(row.project_id) : row.invoice_id ? invoiceProjectMap.get(String(row.invoice_id)) : advanceByPayment.get(String(row.id)) ? advanceProjectMap.get(advanceByPayment.get(String(row.id))!) : undefined).filter((id): id is string => Boolean(id)))];
  const { data: projectRows, error: projectsError } = projectIds.length ? await supabase.from("projects").select("id, name").in("id", projectIds) : { data: [], error: null };
  if (projectsError) throw new Error("Failed to load payment projects.");
  const projectMap = new Map((projectRows || []).map((row) => [String(row.id), String(row.name)]));

  return paymentRows.map((r) => ({
    id: String(r.id),
    paymentNumber: String(r.payment_number),
    invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
    invoiceNumber: r.invoice_id ? invMap.get(String(r.invoice_id)) : undefined,
    advanceId: advanceByPayment.get(String(r.id)),
    advanceNumber: advanceByPayment.get(String(r.id)) ? advanceMap.get(advanceByPayment.get(String(r.id))!) : undefined,
    projectId: r.project_id ? String(r.project_id) : r.invoice_id ? invoiceProjectMap.get(String(r.invoice_id)) : advanceByPayment.get(String(r.id)) ? advanceProjectMap.get(advanceByPayment.get(String(r.id))!) : undefined,
    projectName: projectMap.get(r.project_id ? String(r.project_id) : r.invoice_id ? invoiceProjectMap.get(String(r.invoice_id)) || "" : advanceByPayment.get(String(r.id)) ? advanceProjectMap.get(advanceByPayment.get(String(r.id))!) || "" : ""),
    projectPaymentType: r.project_payment_type === "ADVANCE" || r.project_payment_type === "SETTLEMENT" ? r.project_payment_type : undefined,
    customerId: String(r.customer_id),
    customerName: cusMap.get(String(r.customer_id))?.company_name || "Unknown Customer",
    customerCode: cusMap.get(String(r.customer_id))?.code,
    customerPhone: cusMap.get(String(r.customer_id))?.phone,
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
  const { rpcSupabase } = await requireAdminRpcSession();

  const { data: paymentId, error } = await rpcSupabase.rpc("record_payment_atomic", {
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
