"use server";

import { z } from "zod";
import type { AdvanceOrderEntity, AdvanceInstalmentEntity } from "@/types/admin";
import { requireAdminRpcSession, requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { selectNextUnpaidAdvanceInstalment } from "@/lib/utils/advance-schedule";
import { getBusinessDateString, toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";
import { summarizeAdvanceRows } from "@/lib/admin-controls/advance-summary";
import { recordInvoiceSchedulePayment } from "./payments";

const advanceInstalmentInputSchema = z.object({
  instalmentNumber: z.number().int().positive().optional(),
  label: z.string().optional(),
  amountPaise: z.number().int().positive(),
  dueDate: z.string().min(1),
  status: z.enum(["PENDING", "PAID"]).optional(),
  paidDate: z.string().optional(),
  paymentMode: z.string().optional(),
});

const createAdvanceOrderSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  customerId: z.string().min(1, "Customer is required"),
  invoiceId: z.string().optional(),
  projectId: z.string().optional(),
  agreementId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalOrderValuePaise: z.number().int().positive(),
  initialAdvancePaise: z.number().int().nonnegative().default(0),
  paymentMode: z
    .enum(["CASH", "BANK_TRANSFER"])
    .default("BANK_TRANSFER"),
  initialReceiptReference: z.string().max(200).optional(),
  instalments: z.array(advanceInstalmentInputSchema).min(1),
  notes: z.string().optional(),
});

export type CreateAdvanceOrderInput = z.input<typeof createAdvanceOrderSchema>;

const advanceListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  status: z.enum(["ALL", "OPEN", "PARTLY_PAID", "SETTLED", "CANCELLED"]).optional(),
  customerId: z.string().uuid().optional(), advanceId: z.string().uuid().optional(),
  query: z.string().max(200).optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type AdvanceListOptions = z.infer<typeof advanceListSchema>;

export async function getAdvancePage(input: AdvanceListOptions = {}): Promise<{ advances: AdvanceOrderEntity[]; total: number; totalPages: number }> {
  const options = advanceListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { advances: [], total: 0, totalPages: 1 };
  let customerIds: string[] = [], invoiceIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, invoices] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("invoices").select("id").ilike("invoice_number", pattern).limit(201),
    ]);
    if (customers.error || invoices.error) throw new Error("Unable to search advance customers or invoices.");
    if ((customers.data?.length || 0) > 200 || (invoices.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    customerIds = (customers.data || []).map((row) => String(row.id));
    invoiceIds = (invoices.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("advance_orders").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.customerId) query = query.eq("customer_id", options.customerId);
  if (options.advanceId) query = query.eq("id", options.advanceId);
  if (options.status === "PARTLY_PAID") query = query.in("status", ["PARTLY_PAID", "PARTIALLY_PAID"]);
  else if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const clauses = [`advance_number.ilike.%${search}%`, `notes.ilike.%${search}%`];
    if (customerIds.length) clauses.push(`customer_id.in.(${customerIds.join(",")})`);
    if (invoiceIds.length) clauses.push(`invoice_id.in.(${invoiceIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch advance orders: ${error.message}`);
  const rows = (data || []) as Record<string, unknown>[];
  const advanceIds = rows.map((row) => String(row.id));
  const relatedCustomers = [...new Set(rows.map((row) => String(row.customer_id)))];
  const relatedInvoices = [...new Set(rows.flatMap((row) => row.invoice_id ? [String(row.invoice_id)] : []))];
  const [customers, invoices] = await Promise.all([
    relatedCustomers.length ? supabase.from("customers").select("id, company_name").in("id", relatedCustomers) : Promise.resolve({ data: [], error: null }),
    relatedInvoices.length ? supabase.from("invoices").select("id, invoice_number").in("id", relatedInvoices) : Promise.resolve({ data: [], error: null }),
  ]);
  if (customers.error || invoices.error) throw new Error("Unable to load advance customer or invoice details.");
  const customerMap = new Map((customers.data || []).map((row) => [String(row.id), String(row.company_name)]));
  const invoiceMap = new Map((invoices.data || []).map((row) => [String(row.id), String(row.invoice_number)]));
  const instalmentMap = new Map<string, AdvanceInstalmentEntity[]>();
  if (advanceIds.length) {
    for (let offset = 0; ; offset += 200) {
      const result = await supabase.from("advance_instalments").select("id, advance_id, instalment_number, amount_paise, due_date, status, paid_date, payment_id").in("advance_id", advanceIds).order("due_date", { ascending: true }).order("id", { ascending: true }).range(offset, offset + 199);
      if (result.error) throw new Error("Unable to load advance instalments.");
      for (const row of (result.data || []) as Record<string, unknown>[]) {
        const id = String(row.advance_id), instalments = instalmentMap.get(id) || [];
        instalments.push({ id: String(row.id), advanceId: id, instalmentNumber: Number(row.instalment_number), amountPaise: Number(row.amount_paise), dueDate: String(row.due_date), status: String(row.status) as AdvanceInstalmentEntity["status"], paidDate: row.paid_date ? String(row.paid_date) : undefined, paymentId: row.payment_id ? String(row.payment_id) : undefined });
        instalmentMap.set(id, instalments);
      }
      if ((result.data?.length || 0) < 200) break;
    }
  }
  const advances = rows.map((row): AdvanceOrderEntity => {
    const id = String(row.id), instalments = instalmentMap.get(id) || [];
    const next = selectNextUnpaidAdvanceInstalment(instalments);
    const status = String(row.status || "OPEN");
    return { id, advanceNumber: String(row.advance_number), customerId: String(row.customer_id), customerName: customerMap.get(String(row.customer_id)) || "Unknown Customer", invoiceId: row.invoice_id ? String(row.invoice_id) : undefined, invoiceNumber: row.invoice_id ? invoiceMap.get(String(row.invoice_id)) : undefined, scheduleSource: row.schedule_source === "INVOICE_PAYMENT_PLAN" || Boolean(row.invoice_id) ? "INVOICE_PAYMENT_PLAN" : "STANDALONE", projectId: row.project_id ? String(row.project_id) : undefined, agreementId: row.agreement_id ? String(row.agreement_id) : undefined, businessDivision: String(row.business_division) as AdvanceOrderEntity["businessDivision"], totalOrderValuePaise: Number(row.total_order_value_paise || 0), receivedPaise: Number(row.received_paise || 0), balancePaise: Number(row.balance_paise || 0), status: status === "CANCELLED" ? "CANCELLED" : status === "SETTLED" ? "SETTLED" : status === "PARTIALLY_PAID" || status === "PARTLY_PAID" ? "PARTLY_PAID" : "OPEN", nextDueDate: next?.dueDate, nextDueAmountPaise: next?.amountPaise, instalments, notes: row.notes ? String(row.notes) : undefined, createdAt: String(row.created_at), updatedAt: String(row.updated_at) };
  });
  const total = count ?? 0;
  return { advances, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getAdvancesForExport(input: AdvanceListOptions = {}): Promise<AdvanceOrderEntity[]> {
  const first = await getAdvancePage({ ...input, page: 1, limit: 200 });
  const result = [...first.advances];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getAdvancePage({ ...input, page, limit: 200 })).advances);
  return result;
}

export async function getAdvanceAllocationSummary(input: AdvanceListOptions = {}): Promise<{ receivedPaise: number; appliedPaise: number; unappliedPaise: number }> {
  const advances = (await getAdvancesForExport(input)).filter((advance) => advance.status !== "CANCELLED");
  const receivedPaise = advances.reduce((sum, advance) => sum + advance.receivedPaise, 0);
  if (!advances.length) return { receivedPaise, appliedPaise: 0, unappliedPaise: receivedPaise };
  const { supabase } = await requireAdminSession();
  let appliedPaise = 0;
  for (let offset = 0; offset < advances.length; offset += 200) {
    const ids = advances.slice(offset, offset + 200).map((advance) => advance.id);
    const { data, error } = await supabase.from("advance_allocations").select("amount_paise").in("advance_id", ids);
    if (error) throw new Error(`Unable to load advance allocations: ${error.message}`);
    appliedPaise += (data || []).reduce((sum, row) => sum + Number(row.amount_paise || 0), 0);
  }
  return { receivedPaise, appliedPaise, unappliedPaise: Math.max(0, receivedPaise - appliedPaise) };
}

/** Aggregate cards over the same authorized filters without loading customer, invoice, or instalment detail. */
export async function getAdvanceSummary(input: AdvanceListOptions = {}): Promise<{ orderValuePaise: number; receivedPaise: number; balancePaise: number }> {
  const options = advanceListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { orderValuePaise: 0, receivedPaise: 0, balancePaise: 0 };
  let customerIds: string[] = [], invoiceIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, invoices] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("invoices").select("id").ilike("invoice_number", pattern).limit(201),
    ]);
    if (customers.error || invoices.error) throw new Error("Unable to search advance customers or invoices.");
    if ((customers.data?.length || 0) > 200 || (invoices.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    customerIds = (customers.data || []).map((row) => String(row.id));
    invoiceIds = (invoices.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("advance_orders").select("status,total_order_value_paise,received_paise,balance_paise").order("id", { ascending: true });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.customerId) query = query.eq("customer_id", options.customerId);
  if (options.advanceId) query = query.eq("id", options.advanceId);
  if (options.status === "PARTLY_PAID") query = query.in("status", ["PARTLY_PAID", "PARTIALLY_PAID"]);
  else if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const clauses = [`advance_number.ilike.%${search}%`, `notes.ilike.%${search}%`];
    if (customerIds.length) clauses.push(`customer_id.in.(${customerIds.join(",")})`);
    if (invoiceIds.length) clauses.push(`invoice_id.in.(${invoiceIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await query.range(offset, offset + 499);
    if (error) throw new Error(`Unable to calculate advance totals: ${error.message}`);
    rows.push(...(data || []) as Record<string, unknown>[]);
    if ((data?.length || 0) < 500) break;
  }
  return summarizeAdvanceRows(rows as { status: string; total_order_value_paise: number | string | null; received_paise: number | string | null; balance_paise: number | string | null }[]);
}

export interface AdvanceRelationshipOptions {
  projects: Array<{ id: string; code: string; name: string; businessDivision: "WEB_DEV" | "DIGITAL_MKT" }>;
}

export async function getAdvanceRelationshipOptions(customerId: string): Promise<AdvanceRelationshipOptions> {
  const { supabase } = await requireAdminSession();
  const { data: projects, error: projectError } = await supabase
    .from("projects")
    .select("id, code, name, business_division")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (projectError) throw new Error(`Failed to load customer projects: ${projectError.message}`);
  return {
    projects: ((projects || []) as Record<string, unknown>[]).map((project) => ({
      id: String(project.id),
      code: String(project.code),
      name: String(project.name),
      businessDivision: String(project.business_division) as "WEB_DEV" | "DIGITAL_MKT",
    })),
  };
}

export async function getAdvanceOrders(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string
): Promise<AdvanceOrderEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("advance_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }
  if (customerId) query = query.eq("customer_id", customerId);

  const [{ data: rows, error }, { data: cusRows }] = await Promise.all([
    query,
    customerId
      ? supabase.from("customers").select("id, company_name").eq("id", customerId)
      : supabase.from("customers").select("id, company_name"),
  ]);

  if (error) {
    throw new Error(`Failed to fetch advance orders: ${error.message}`);
  }

  const advanceIds = ((rows || []) as unknown as { id: string }[]).map((row) => row.id);
  const { data: instRows, error: instalmentError } = advanceIds.length
    ? await supabase.from("advance_instalments").select("id, advance_id, instalment_number, amount_paise, due_date, status, paid_date, payment_id").in("advance_id", advanceIds).order("due_date", { ascending: true })
    : { data: [], error: null };
  if (instalmentError) throw new Error(`Failed to load advance instalments: ${instalmentError.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  const instMap = new Map<string, AdvanceInstalmentEntity[]>();
  for (const r of (instRows || []) as Record<string, unknown>[]) {
    const advId = String(r.advance_id);
    const arr = instMap.get(advId) || [];
    arr.push({
      id: String(r.id),
      advanceId: advId,
      instalmentNumber: Number(r.instalment_number || arr.length + 1),
      amountPaise: Number(r.amount_paise || 0),
      dueDate: String(r.due_date),
      status: String(r.status) as AdvanceInstalmentEntity["status"],
      paidDate: r.paid_date ? String(r.paid_date) : undefined,
      paymentId: r.payment_id ? String(r.payment_id) : undefined,
    });
    instMap.set(advId, arr);
  }

  return ((rows || []) as unknown as Record<string, unknown>[]).map((r) => {
    const id = String(r.id);
    const instalments = instMap.get(id) || [];
    const nextUnpaid = selectNextUnpaidAdvanceInstalment(instalments);
    const rawStatus = String(r.status || "OPEN");
    const mappedStatus: AdvanceOrderEntity["status"] =
      rawStatus === "CANCELLED"
        ? "CANCELLED"
        : rawStatus === "SETTLED"
        ? "SETTLED"
        : rawStatus === "PARTIALLY_PAID" || rawStatus === "PARTLY_PAID"
        ? "PARTLY_PAID"
        : "OPEN";
    return {
      id,
      advanceNumber: String(r.advance_number),
      customerId: String(r.customer_id),
      customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
      invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
      scheduleSource: r.schedule_source === "INVOICE_PAYMENT_PLAN" || Boolean(r.invoice_id) ? "INVOICE_PAYMENT_PLAN" : "STANDALONE",
      projectId: r.project_id ? String(r.project_id) : undefined,
      agreementId: r.agreement_id ? String(r.agreement_id) : undefined,
      businessDivision: String(r.business_division) as AdvanceOrderEntity["businessDivision"],
      totalOrderValuePaise: Number(r.total_order_value_paise || 0),
      receivedPaise: Number(r.received_paise || 0),
      balancePaise: Number(r.balance_paise || 0),
      status: mappedStatus,
      nextDueDate: nextUnpaid?.dueDate,
      nextDueAmountPaise: nextUnpaid?.amountPaise,
      instalments,
      notes: r.notes ? String(r.notes) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

export async function getAdvanceOrderById(id: string): Promise<AdvanceOrderEntity | null> {
  const list = await getAdvanceOrders();
  return list.find((a) => a.id === id) || null;
}

export interface ProjectAdvanceAllocation {
  id: string;
  advanceId: string;
  invoiceId: string;
  invoiceProjectId?: string;
  amountPaise: number;
  allocatedAt: string;
}

/** Reads existing advance allocations for one project without changing receipt or invoice records. */
export async function getProjectAdvanceAllocations(projectId: string): Promise<ProjectAdvanceAllocation[]> {
  const id = z.string().uuid().parse(projectId);
  const { supabase } = await requireAdminSession();
  const [{ data: advances, error: advanceError }, { data: invoices, error: invoiceError }] = await Promise.all([
    supabase.from("advance_orders").select("id").eq("project_id", id),
    supabase.from("invoices").select("id").eq("project_id", id),
  ]);
  if (advanceError || invoiceError) throw new Error("Unable to load project advance allocations.");
  const invoiceIds = (invoices || []).map((row) => String(row.id));
  const linkedAdvances = invoiceIds.length
    ? await supabase.from("advance_orders").select("id").in("invoice_id", invoiceIds)
    : { data: [], error: null };
  if (linkedAdvances.error) throw new Error("Unable to load project advance allocations.");
  const advanceIds = [...new Set([...(advances || []), ...(linkedAdvances.data || [])].map((row) => String(row.id)))];
  if (!advanceIds.length) return [];
  const { data, error } = await supabase
    .from("advance_allocations")
    .select("id, advance_id, invoice_id, amount_paise, allocated_at")
    .in("advance_id", advanceIds)
    .order("allocated_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error("Unable to load project advance allocations.");
  const invoiceProjectIds = new Set(invoiceIds);
  const allocationInvoiceIds = [...new Set((data || []).map((row) => String(row.invoice_id)))];
  const otherInvoices = allocationInvoiceIds.filter((invoiceId) => !invoiceProjectIds.has(invoiceId));
  let otherProjectByInvoice = new Map<string, string>();
  if (otherInvoices.length) {
    const { data: relatedInvoices, error: relatedError } = await supabase.from("invoices").select("id, project_id").in("id", otherInvoices);
    if (relatedError) throw new Error("Unable to verify project advance allocation relationships.");
    otherProjectByInvoice = new Map((relatedInvoices || []).map((row) => [String(row.id), row.project_id ? String(row.project_id) : ""]));
  }
  return (data || []).map((row) => {
    const invoiceId = String(row.invoice_id);
    return {
      id: String(row.id),
      advanceId: String(row.advance_id),
      invoiceId,
      invoiceProjectId: invoiceProjectIds.has(invoiceId) ? id : otherProjectByInvoice.get(invoiceId) || undefined,
      amountPaise: Number(row.amount_paise || 0),
      allocatedAt: String(row.allocated_at),
    };
  });
}

export async function createAdvanceOrder(
  input: CreateAdvanceOrderInput
): Promise<void> {
  const parsed = createAdvanceOrderSchema.parse(input);
  const { rpcSupabase, session } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("create_advance_order_atomic", {
    p_advance: {
      customer_id: parsed.customerId,
      invoice_id: parsed.invoiceId || null,
      project_id: parsed.projectId || null,
      agreement_id: parsed.agreementId || null,
      business_division: parsed.businessDivision,
      total_order_value_paise: parsed.totalOrderValuePaise,
      notes: parsed.notes?.trim() || null,
    },
    p_instalments: parsed.instalments.map((inst, idx) => ({
      instalment_number: inst.instalmentNumber || idx + 1,
      amount_paise: inst.amountPaise,
      due_date: inst.dueDate,
      status: inst.status || "PENDING",
      paid_date: inst.status === "PAID" ? inst.paidDate || inst.dueDate : null,
      payment_mode: inst.status === "PAID" ? inst.paymentMode || parsed.paymentMode : null,
      reference_note: inst.status === "PAID" ? parsed.initialReceiptReference || null : null,
    })),
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.idempotencyKey || crypto.randomUUID(),
  } as never);
  if (error || !data) throw new Error(error?.message || "Failed to create advance order.");
  const result = data as { advance_id?: string; replayed?: boolean };
  if (!result.advance_id) throw new Error("Advance order was saved but could not be confirmed.");
}

export async function markAdvanceInstalmentPaid(
  advanceId: string,
  instalmentId: string,
  paymentMode: "CASH" | "BANK_TRANSFER",
  paymentDate?: string
): Promise<AdvanceOrderEntity> {
  const effectiveDate = paymentDate || getBusinessDateString();
  const advance = await getAdvanceOrderById(advanceId);
  if (!advance) throw new Error("Advance order not found.");
  const instalment = advance.instalments.find((item) => item.id === instalmentId);
  if (!instalment) throw new Error("Advance instalment not found.");
  const paymentId = advance.scheduleSource === "INVOICE_PAYMENT_PLAN"
    ? await recordInvoiceSchedulePayment({
      scheduleType: "ADVANCE",
      parentId: advanceId,
      instalmentId,
      amountPaise: instalment.amountPaise,
      paymentMode,
      paymentDate: effectiveDate,
      idempotencyKey: instalmentId,
    })
    : await settleAdvanceInstalment(advanceId, instalmentId, paymentMode, effectiveDate);

  // The invoice-linked RPC writes the settlement and its audit row atomically.
  // Keep the legacy client audit only for standalone advance settlements.
  if (advance.scheduleSource !== "INVOICE_PAYMENT_PLAN") {
    await recordAudit({
      action: "SETTLE_ADVANCE_INSTALMENT",
      entityType: "ADVANCE_ORDER",
      entityId: advanceId,
      metadata: { instalmentId, paymentId, paymentMode },
    });
  }

  return (await getAdvanceOrderById(advanceId))!;
}

export async function correctDuplicateAdvanceReceipt(input: {
  advanceId: string;
  paymentId: string;
  reason: string;
}): Promise<void> {
  if (input.reason.trim().length < 12) throw new Error("Enter an audit reason of at least 12 characters.");
  const { rpcSupabase } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("correct_duplicate_advance_atomic", {
    p_advance_id: input.advanceId,
    p_payment_id: input.paymentId,
    p_reason: input.reason.trim(),
  } as never);
  if (error) throw new Error(error.message);
}

async function settleAdvanceInstalment(
  advanceId: string,
  instalmentId: string,
  paymentMode: "CASH" | "BANK_TRANSFER",
  paymentDate?: string
): Promise<string> {
  const { rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("settle_advance_instalment_atomic", {
    p_advance_id: advanceId,
    p_instalment_id: instalmentId,
    p_payment_mode: paymentMode,
    p_payment_date: paymentDate || getBusinessDateString(),
    p_idempotency_key: `advance:${advanceId}:instalment:${instalmentId}`,
  } as never);
  if (error || !data) throw new Error(error?.message || "Failed to settle advance instalment.");
  return String(data);
}

export async function allocateAdvanceToInvoice(
  advanceId: string,
  invoiceId: string,
  amountPaise: number,
  idempotencyKey?: string
): Promise<{ success: boolean; allocationId?: string; error?: string }> {
  const { session, rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("allocate_advance_to_invoice_atomic", {
    p_advance_id: advanceId,
    p_invoice_id: invoiceId,
    p_amount_paise: amountPaise,
    p_actor_email: session.profile.email,
    p_idempotency_key: idempotencyKey || `alloc:${advanceId}:${invoiceId}:${amountPaise}`,
  } as never);

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to allocate advance to invoice." };
  }

  await recordAudit({
    action: "ALLOCATE_ADVANCE_TO_INVOICE",
    entityType: "ADVANCE_ORDER",
    entityId: advanceId,
    metadata: { invoiceId, amountPaise, allocationId: String(data) },
  });

  return { success: true, allocationId: String(data) };
}

export async function editAdvanceOrder(input: {
  advanceId: string;
  totalOrderValuePaise: number;
  notes?: string;
  reason: string;
  pendingInstalments: { amountPaise: number; dueDate: string }[];
}): Promise<AdvanceOrderEntity> {
  const { session, supabase } = await requireAdminSession();
  const existing = await getAdvanceOrderById(input.advanceId);
  if (!existing) throw new Error("Advance order not found.");
  if (!input.reason?.trim()) throw new Error("Audit reason is required to edit an advance order.");
  if (input.totalOrderValuePaise < existing.receivedPaise) {
    throw new Error(
      `Edited order value (${input.totalOrderValuePaise} paise) cannot be less than already received amount (${existing.receivedPaise} paise).`
    );
  }

  const paidInstalments = existing.instalments.filter((i) => i.status === "PAID");
  const nextNumberStart = paidInstalments.reduce((max, i) => Math.max(max, i.instalmentNumber), 0) + 1;

  const newBalance = Math.max(0, input.totalOrderValuePaise - existing.receivedPaise);
  const newStatus = newBalance === 0 ? "SETTLED" : existing.receivedPaise > 0 ? "PARTLY_PAID" : "OPEN";
  const nextDue = input.pendingInstalments.map((x) => x.dueDate).sort()[0] || null;

  await supabase
    .from("advance_instalments")
    .delete()
    .eq("advance_id", input.advanceId)
    .neq("status", "PAID");

  if (input.pendingInstalments.length > 0) {
    await supabase.from("advance_instalments").insert(
      input.pendingInstalments.map((inst, idx) => ({
        advance_id: input.advanceId,
        instalment_number: nextNumberStart + idx,
        amount_paise: inst.amountPaise,
        due_date: inst.dueDate,
        status: "PENDING",
      })) as never
    );
  }

  const { error: updErr } = await supabase
    .from("advance_orders")
    .update({
      total_order_value_paise: input.totalOrderValuePaise,
      balance_paise: newBalance,
      status: newStatus,
      next_due_date: nextDue,
      notes: input.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", input.advanceId);

  if (updErr) throw new Error(updErr.message);

  await recordAudit({
    action: "EDIT_ADVANCE_ORDER",
    entityType: "ADVANCE_ORDER",
    entityId: input.advanceId,
    metadata: {
      actor: session.profile.email,
      reason: input.reason.trim(),
      oldValue: {
        totalOrderValuePaise: existing.totalOrderValuePaise,
        notes: existing.notes,
        pendingCount: existing.instalments.filter((i) => i.status !== "PAID").length,
      },
      newValue: {
        totalOrderValuePaise: input.totalOrderValuePaise,
        notes: input.notes?.trim() || null,
        pendingCount: input.pendingInstalments.length,
      },
    },
  });

  return (await getAdvanceOrderById(input.advanceId))!;
}
