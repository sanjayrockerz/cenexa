"use server";

import { z } from "zod";
import type { EmiPlanEntity, EmiInstalmentEntity, InvoiceEntity } from "@/types/admin";
import { requireAdminRpcSession, requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { getInvoices } from "./invoices";
import { recordInvoiceSchedulePayment } from "./payments";
import { getBusinessDateString } from "@/lib/admin-controls/date-range";

const createEmiPlanSchema = z.object({
  customerId: z.string().min(1),
  invoiceId: z.string().optional(),
  serviceId: z.string().optional(),
  serviceName: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalPrincipalPaise: z.number().int().positive(),
  downPaymentPaise: z.number().int().nonnegative().default(0),
  chargeType: z.enum(["FLAT_RUPEE", "PERCENTAGE"]).optional(),
  chargeValue: z.number().nonnegative().optional(),
  durationMonths: z.number().int().min(2).max(36),
  startDate: z.string().min(1),
  idempotencyKey: z.string().uuid(),
}).refine((plan) => plan.downPaymentPaise <= plan.totalPrincipalPaise, {
  message: "Initial payment cannot exceed the invoice principal",
  path: ["downPaymentPaise"],
});

export type CreateEmiPlanInput = z.infer<typeof createEmiPlanSchema>;

export interface CreditAgingReport {
  totalOutstandingPaise: number;
  bucket0to30Paise: number;
  bucket31to60Paise: number;
  bucket61to90Paise: number;
  bucket90PlusPaise: number;
}

async function queryEmiPlans(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string,
  filters: { query?: string; dateFrom?: string; dateTo?: string; status?: "ALL" | EmiPlanEntity["status"] } = {},
  pagination?: { page: number; pageSize: number },
): Promise<{ plans: EmiPlanEntity[]; totalCount: number }> {
  const { supabase } = await requireAdminSession();

  const rawSearch = (filters.query || "").trim();
  const search = rawSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  let matchingCustomerIds: string[] = [];
  if (search) {
    const [customers, plans] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.%${search}%,code.ilike.%${search}%`).limit(201),
      supabase.from("emi_plans").select("id").ilike("emi_number", `%${search}%`).limit(201),
    ]);
    if (customers.error || plans.error) throw new Error("Failed to search EMI schedules.");
    if ((customers.data?.length || 0) > 200 || (plans.data?.length || 0) > 200) throw new Error("Search matches too many EMI schedules. Enter a more specific term.");
    matchingCustomerIds = (customers.data || []).map((row) => String(row.id));
    const matchingPlanIds = (plans.data || []).map((row) => String(row.id));
    if (!matchingCustomerIds.length && !matchingPlanIds.length) return { plans: [], totalCount: 0 };
  }

  let matchingDuePlanIds: string[] = [];
  if (filters.dateFrom || filters.dateTo) {
    let dueQuery = supabase.from("emi_instalments").select("emi_id").order("emi_id", { ascending: true });
    if (filters.dateFrom) dueQuery = dueQuery.gte("due_date", filters.dateFrom);
    if (filters.dateTo) dueQuery = dueQuery.lte("due_date", filters.dateTo);
    for (let offset = 0; ; offset += 200) {
      const { data, error } = await dueQuery.range(offset, offset + 199);
      if (error) throw new Error("Failed to filter EMI schedules by due date.");
      matchingDuePlanIds.push(...(data || []).map((row) => String(row.emi_id)));
      if ((data?.length || 0) < 200) break;
    }
    matchingDuePlanIds = [...new Set(matchingDuePlanIds)];
    if (!matchingDuePlanIds.length) return { plans: [], totalCount: 0 };
  }

  let query = supabase.from("emi_plans").select("*", pagination ? { count: "exact" } : undefined).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }
  if (customerId) query = query.eq("customer_id", customerId);
  if (filters.status && filters.status !== "ALL") query = query.eq("status", filters.status);
  if (matchingDuePlanIds.length) query = query.in("id", matchingDuePlanIds);
  if (search) {
    const matchingPlanIds = await supabase.from("emi_plans").select("id").ilike("emi_number", `%${search}%`).limit(201);
    if (matchingPlanIds.error) throw new Error("Failed to search EMI identifiers.");
    const ids = (matchingPlanIds.data || []).map((row) => String(row.id));
    const clauses = [];
    if (matchingCustomerIds.length) clauses.push(`customer_id.in.(${matchingCustomerIds.join(",")})`);
    if (ids.length) clauses.push(`id.in.(${ids.join(",")})`);
    if (clauses.length) query = query.or(clauses.join(","));
  }
  const rows: Record<string, unknown>[] = [];
  let totalCount = 0;
  if (pagination) {
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = Math.min(100, Math.max(1, Math.trunc(pagination.pageSize)));
    const offset = (page - 1) * pageSize;
    const { data, error, count } = await query.range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed to fetch EMI plans: ${error.message}`);
    rows.push(...(data || []) as Record<string, unknown>[]);
    totalCount = count || 0;
  } else {
    for (let offset = 0; ; offset += 200) {
      const { data, error } = await query.range(offset, offset + 199);
      if (error) throw new Error(`Failed to fetch EMI plans: ${error.message}`);
      rows.push(...(data || []) as Record<string, unknown>[]);
      if ((data?.length || 0) < 200) break;
    }
    totalCount = rows.length;
  }

  const customerIds = [...new Set(rows.map((row) => String(row.customer_id)))];
  const cusRows: { id: string; company_name: string }[] = [];
  for (let offset = 0; offset < customerIds.length; offset += 200) {
    const { data, error } = await supabase.from("customers").select("id, company_name").in("id", customerIds.slice(offset, offset + 200));
    if (error) throw new Error("Failed to load EMI customer names.");
    cusRows.push(...(data || []) as { id: string; company_name: string }[]);
  }

  const planIds = rows.map((row) => String(row.id));
  const instRows: Record<string, unknown>[] = [];
  for (let planOffset = 0; planOffset < planIds.length; planOffset += 100) {
    const planChunk = planIds.slice(planOffset, planOffset + 100);
    for (let offset = 0; ; offset += 200) {
      const { data, error } = await supabase.from("emi_instalments").select("*").in("emi_id", planChunk).order("instalment_number", { ascending: true }).range(offset, offset + 199);
      if (error) throw new Error(`Failed to fetch EMI instalments: ${error.message}`);
      instRows.push(...(data || []) as Record<string, unknown>[]);
      if ((data?.length || 0) < 200) break;
    }
  }

  const cusMap = new Map<string, string>(
    cusRows.map((c) => [c.id, c.company_name])
  );

  const instMap = new Map<string, EmiInstalmentEntity[]>();
  for (const r of instRows) {
    const planId = String(r.emi_id);
    const arr = instMap.get(planId) || [];
    arr.push({
      id: String(r.id),
      emiId: planId,
      instalmentNumber: Number(r.instalment_number || 1),
      amountPaise: Number(r.amount_paise || 0),
      dueDate: String(r.due_date),
      status: String(r.status) as EmiInstalmentEntity["status"],
      paidDate: r.paid_date ? String(r.paid_date) : undefined,
      paymentId: r.payment_id ? String(r.payment_id) : undefined,
    });
    instMap.set(planId, arr);
  }

  const plans = rows.map((r) => {
    const id = String(r.id);
    return {
      id,
      emiNumber: String(r.emi_number || ""),
      customerId: String(r.customer_id),
      customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
      invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
      scheduleSource: (r.schedule_source === "INVOICE_PAYMENT_PLAN" || Boolean(r.invoice_id) ? "INVOICE_PAYMENT_PLAN" : "STANDALONE") as EmiPlanEntity["scheduleSource"],
      businessDivision: String(r.business_division) as EmiPlanEntity["businessDivision"],
      totalPrincipalPaise: Number(r.total_principal_paise || 0),
      downPaymentPaise: Number(r.down_payment_paise || 0),
      chargePaise: Number(r.charge_paise || 0),
      totalPayablePaise: Number(r.total_payable_paise || 0),
      durationMonths: Number(r.duration_months || 1),
      monthlyInstalmentPaise: Number(r.monthly_instalment_paise || 0),
      startDate: String(r.start_date),
      status: String(r.status) as EmiPlanEntity["status"],
      instalments: instMap.get(id) || [],
      createdAt: String(r.created_at),
    };
  });
  return { plans, totalCount };
}

export async function getEmiPlans(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string,
  filters: { query?: string; dateFrom?: string; dateTo?: string; status?: "ALL" | EmiPlanEntity["status"] } = {},
): Promise<EmiPlanEntity[]> {
  return (await queryEmiPlans(division, customerId, filters)).plans;
}

export async function getEmiPlansPage(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId: string | undefined,
  filters: { query?: string; dateFrom?: string; dateTo?: string; status?: "ALL" | EmiPlanEntity["status"] },
  page: number,
  pageSize: number,
): Promise<{ plans: EmiPlanEntity[]; totalCount: number }> {
  return queryEmiPlans(division, customerId, filters, { page, pageSize });
}

export async function createEmiPlan(input: CreateEmiPlanInput): Promise<EmiPlanEntity> {
  const parsed = createEmiPlanSchema.parse(input);
  const { session, rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("create_emi_plan_atomic", {
    p_plan: {
      customer_id: parsed.customerId,
      invoice_id: parsed.invoiceId || null,
      business_division: parsed.businessDivision,
      total_principal_paise: parsed.totalPrincipalPaise,
      down_payment_paise: parsed.downPaymentPaise,
      charge_type: parsed.chargeType || null,
      charge_value: parsed.chargeValue || 0,
      duration_months: parsed.durationMonths,
      start_date: parsed.startDate,
      service_id: parsed.serviceId || null,
      service_name: parsed.serviceName || null,
    },
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.idempotencyKey,
  } as never);
  const result = data as { emi_plan_id?: string; replayed?: boolean } | null;
  if (error || !result?.emi_plan_id) throw new Error(error?.message || "Failed to create EMI plan.");
  const all = await getEmiPlans();
  const created = all.find((p) => p.id === result.emi_plan_id);
  if (!created) throw new Error("EMI plan was saved, but its schedule could not be loaded. Retry the same request to recover it.");
  return created;
}

export async function getCreditAgingReport(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  preloadedInvoices?: InvoiceEntity[]
): Promise<CreditAgingReport> {
  const invoices = preloadedInvoices || (await getInvoices({ division }));
  const now = new Date();
  let totalOutstandingPaise = 0;
  let bucket0to30Paise = 0;
  let bucket31to60Paise = 0;
  let bucket61to90Paise = 0;
  let bucket90PlusPaise = 0;

  for (const inv of invoices) {
    if (inv.status === "PAID" || inv.status === "DRAFT" || inv.status === "CANCELLED" || inv.balancePaise <= 0) {
      continue;
    }
    totalOutstandingPaise += inv.balancePaise;
    const due = new Date(inv.dueDate);
    const daysPast = Math.max(0, Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)));
    if (daysPast <= 30) bucket0to30Paise += inv.balancePaise;
    else if (daysPast <= 60) bucket31to60Paise += inv.balancePaise;
    else if (daysPast <= 90) bucket61to90Paise += inv.balancePaise;
    else bucket90PlusPaise += inv.balancePaise;
  }

  return {
    totalOutstandingPaise,
    bucket0to30Paise,
    bucket31to60Paise,
    bucket61to90Paise,
    bucket90PlusPaise,
  };
}

export async function generateEmiInstalmentInvoice(
  emiId: string,
  instalmentId: string,
  issueAsDraft = true
): Promise<{ invoiceId: string }> {
  const { rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await (rpcSupabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: string | null; error: { message: string } | null }>;
  }).rpc("generate_emi_instalment_invoice_atomic", {
    p_emi_id: emiId,
    p_instalment_id: instalmentId,
    p_issue_as_draft: issueAsDraft,
  });
  if (error || !data) {
    throw new Error(error?.message || "Failed to generate EMI instalment invoice.");
  }
  await recordAudit({
    action: "GENERATE_EMI_INSTALMENT_INVOICE",
    entityType: "EMI_PLAN",
    entityId: emiId,
    metadata: { instalmentId, invoiceId: data, issueAsDraft },
  });
  return { invoiceId: data };
}

export async function recordEmiInstalmentCollection(input: {
  emiId: string;
  instalmentId: string;
  paymentMode: "BANK_TRANSFER" | "CASH";
  paymentDate?: string;
  referenceNote?: string;
}): Promise<void> {
  const { session, supabase, rpcSupabase } = await requireAdminRpcSession();
  const { data: plan } = await supabase.from("emi_plans").select("*").eq("id", input.emiId).single();
  const { data: inst } = await supabase.from("emi_instalments").select("*").eq("id", input.instalmentId).single();
  if (!plan || !inst) throw new Error("EMI plan or instalment not found.");
  const p = plan as { id: string; customer_id: string; business_division: string; invoice_id?: string | null; schedule_source?: string };
  const i = inst as { id: string; amount_paise: number; status: string };
  if (i.status === "PAID") throw new Error("Instalment is already marked PAID.");

  if (p.invoice_id) {
    await recordInvoiceSchedulePayment({
      scheduleType: "EMI",
      parentId: p.id,
      instalmentId: i.id,
      amountPaise: i.amount_paise,
      paymentMode: input.paymentMode,
      paymentDate: input.paymentDate || getBusinessDateString(),
      referenceNote: input.referenceNote,
      idempotencyKey: i.id,
    });
    return;
  }

  // Ensure an eligible non-draft invoice exists for this instalment
  const { invoiceId } = await generateEmiInstalmentInvoice(p.id, i.id, false);
  const payDate = input.paymentDate || getBusinessDateString();

  const { error: payErr } = await (rpcSupabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  }).rpc("record_payment_atomic", {
    p_invoice_id: invoiceId,
    p_customer_id: p.customer_id,
    p_business_division: p.business_division,
    p_amount_paise: i.amount_paise,
    p_payment_mode: input.paymentMode,
    p_payment_date: payDate,
    p_reference_note: input.referenceNote || "EMI instalment collection",
    p_allocation_type: "EMI_INSTALLMENT",
    p_idempotency_key: `emi-inst-${i.id}`,
  });
  if (payErr) throw new Error(payErr.message);

  const { error: settleError } = await rpcSupabase.rpc("mark_emi_instalment_paid_atomic", {
    p_emi_id: p.id,
    p_instalment_id: i.id,
    p_paid_date: payDate,
    p_actor_id: session.profile.id,
  } as never);
  if (settleError) throw new Error(settleError.message);
}

export async function amendEmiSchedule(input: {
  emiId: string;
  reason: string;
  updates: { instalmentId: string; dueDate: string; amountPaise: number }[];
}): Promise<void> {
  const { session, rpcSupabase } = await requireAdminRpcSession();
  if (!input.reason?.trim()) throw new Error("Audit reason is required to amend an EMI schedule.");
  const { error } = await rpcSupabase.rpc("amend_emi_schedule_atomic", {
    p_emi_id: input.emiId,
    p_updates: input.updates.map((update) => ({
      instalmentId: update.instalmentId,
      dueDate: update.dueDate,
      amountPaise: update.amountPaise,
    })),
    p_reason: input.reason.trim(),
    p_actor_id: session.profile.id,
  } as never);
  if (error) throw new Error(error.message);
}

export async function settleEmiEarly(input: {
  emiId: string;
  paymentMode: "BANK_TRANSFER" | "CASH";
  paymentDate?: string;
  referenceNote?: string;
}): Promise<number> {
  const { session, supabase } = await requireAdminSession();
  const { data: unpaid } = await supabase
    .from("emi_instalments")
    .select("id")
    .eq("emi_id", input.emiId)
    .neq("status", "PAID")
    .order("instalment_number");

  const list = (unpaid || []) as { id: string }[];
  if (list.length === 0) throw new Error("No unpaid EMI instalments remaining.");

  for (const inst of list) {
    await recordEmiInstalmentCollection({
      emiId: input.emiId,
      instalmentId: inst.id,
      paymentMode: input.paymentMode,
      paymentDate: input.paymentDate,
      referenceNote: input.referenceNote || "Early EMI settlement",
    });
  }

  await recordAudit({
    action: "EARLY_SETTLE_EMI",
    entityType: "EMI_PLAN",
    entityId: input.emiId,
    metadata: {
      actor: session.profile.email,
      settledInstalments: list.length,
      paymentMode: input.paymentMode,
      referenceNote: input.referenceNote || null,
    },
  });

  return list.length;
}
