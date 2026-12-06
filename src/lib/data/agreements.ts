"use server";

// This repository's generated Supabase types predate the forward migration.
// The boundary is intentionally isolated here until types are regenerated after deployment.
/* eslint-disable @typescript-eslint/no-explicit-any */

import { z } from "zod";
import type {
  AgreementChargeComponentEntity,
  BillingOccurrenceEntity,
  BillingScheduleEntity,
  CommercialAgreementEntity,
} from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

const frequency = z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]);
const componentSchema = z.object({
  description: z.string().min(2),
  serviceId: z.string().uuid().optional(),
  amountPaise: z.number().int().nonnegative(),
  quantity: z.number().int().positive().default(1),
  frequency,
  billingTrigger: z.enum(["SCHEDULED", "MILESTONE", "MANUAL"]).default("SCHEDULED"),
  anchorDate: z.string().min(10),
  startDate: z.string().min(10),
  endDate: z.string().min(10).optional(),
  dueTermsDays: z.number().int().min(0).max(365).default(15),
  milestoneId: z.string().uuid().optional(),
});

const agreementSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  customerId: z.string().uuid(),
  name: z.string().min(2),
  arrangementType: z.enum(["ONE_TIME", "RETAINER", "SAAS", "HOSTING", "DOMAIN", "MAINTENANCE", "HYBRID", "CUSTOM"]),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  serviceId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  responsibleWorkerId: z.string().uuid().optional(),
  startDate: z.string().min(10),
  endDate: z.string().min(10).optional(),
  paymentTermsDays: z.number().int().min(0).max(365).default(15),
  renewalType: z.enum(["NONE", "MONTHLY", "YEARLY", "CUSTOM"]).default("NONE"),
  renewalNoticeDays: z.number().int().min(0).default(30),
  timezone: z.string().default("Asia/Kolkata"),
  notes: z.string().optional(),
  components: z.array(componentSchema).min(1),
});

export type AgreementInput = z.input<typeof agreementSchema>;

type Db = any;

function mapComponent(row: Record<string, unknown>): AgreementChargeComponentEntity {
  return {
    id: String(row.id),
    description: String(row.description),
    amountPaise: Number(row.amount_paise),
    quantity: Number(row.quantity),
    frequency: String(row.frequency) as AgreementChargeComponentEntity["frequency"],
    billingTrigger: String(row.billing_trigger) as AgreementChargeComponentEntity["billingTrigger"],
    anchorDate: String(row.anchor_date),
    startDate: String(row.start_date),
    endDate: row.end_date ? String(row.end_date) : undefined,
    dueTermsDays: Number(row.due_terms_days),
    milestoneId: row.milestone_id ? String(row.milestone_id) : undefined,
    status: String(row.status) as AgreementChargeComponentEntity["status"],
  };
}

function mapSchedule(row: Record<string, unknown>): BillingScheduleEntity {
  return {
    id: String(row.id),
    componentId: String(row.component_id),
    frequency: String(row.frequency) as BillingScheduleEntity["frequency"],
    anchorDate: String(row.anchor_date),
    nextBillingDate: String(row.next_billing_date),
    lastProcessedPeriod: row.last_processed_period ? String(row.last_processed_period) : undefined,
    timezone: String(row.timezone),
    status: String(row.status) as BillingScheduleEntity["status"],
    lastError: row.last_error ? String(row.last_error) : undefined,
  };
}

function mapOccurrence(row: Record<string, unknown>): BillingOccurrenceEntity {
  return {
    id: String(row.id),
    agreementId: String(row.agreement_id),
    agreementCode: row.agreement_code ? String(row.agreement_code) : undefined,
    customerId: String(row.customer_id),
    componentId: String(row.component_id),
    servicePeriodStart: String(row.service_period_start),
    servicePeriodEnd: String(row.service_period_end),
    amountPaise: Number(row.amount_paise),
    dueDate: String(row.due_date),
    state: String(row.state) as BillingOccurrenceEntity["state"],
    invoiceId: row.invoice_id ? String(row.invoice_id) : undefined,
    triggerKey: String(row.trigger_key),
  };
}

export async function getAgreements(options?: { status?: string; customerId?: string; search?: string }): Promise<CommercialAgreementEntity[]> {
  const { supabase } = await requireAdminSession();
  const db = supabase as Db;
  let query = db.from("commercial_agreements").select("*").order("created_at", { ascending: false });
  let customerQuery = db.from("customers").select("id, company_name");
  if (options?.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (options?.customerId) {
    query = query.eq("customer_id", options.customerId);
    customerQuery = customerQuery.eq("id", options.customerId);
  }
  const [{ data: agreements, error }, { data: customers }] = await Promise.all([
    query,
    customerQuery,
  ]);
  if (error) throw new Error(`Failed to fetch agreements: ${error.message}`);
  const agreementIds = (agreements || []).map((a: any) => String(a.id));
  if (agreementIds.length === 0) return [];
  const { data: versions, error: versionsError } = await db.from("commercial_agreement_versions").select("*").in("agreement_id", agreementIds);
  if (versionsError) throw new Error(`Failed to fetch agreement versions: ${versionsError.message}`);
  const versionIds = (versions || []).map((v: any) => String(v.id));
  const [{ data: components, error: componentsError }, { data: occurrences, error: occurrencesError }] = await Promise.all([
    versionIds.length ? db.from("agreement_charge_components").select("*").in("agreement_version_id", versionIds) : Promise.resolve({ data: [], error: null }),
    db.from("billing_occurrences").select("*").in("agreement_id", agreementIds).order("due_date", { ascending: true }),
  ]);
  if (componentsError) throw new Error(`Failed to fetch agreement components: ${componentsError.message}`);
  if (occurrencesError) throw new Error(`Failed to fetch billing occurrences: ${occurrencesError.message}`);
  const componentIds = (components || []).map((c: any) => String(c.id));
  const { data: schedules, error: schedulesError } = componentIds.length
    ? await db.from("billing_schedules").select("*").in("component_id", componentIds)
    : { data: [], error: null };
  if (schedulesError) throw new Error(`Failed to fetch billing schedules: ${schedulesError.message}`);
  const customerMap = new Map((customers || []).map((c: any) => [String(c.id), String(c.company_name)]));
  const versionById = new Map<string, any>((versions || []).map((v: any) => [String(v.id), v]));
  const componentById = new Map<string, any>((components || []).map((c: any) => [String(c.id), c]));
  const versionMap = new Map<string, any[]>();
  for (const v of (versions || []) as any[]) versionMap.set(String(v.agreement_id), [...(versionMap.get(String(v.agreement_id)) || []), v]);
  const componentMap = new Map<string, any[]>();
  for (const c of (components || []) as any[]) {
    const version = versionById.get(String(c.agreement_version_id));
    if (version) componentMap.set(String(version.agreement_id), [...(componentMap.get(String(version.agreement_id)) || []), c]);
  }
  const scheduleMap = new Map<string, any[]>();
  for (const s of (schedules || []) as any[]) {
    const component = componentById.get(String(s.component_id));
    const version = component && versionById.get(String(component.agreement_version_id));
    if (version) scheduleMap.set(String(version.agreement_id), [...(scheduleMap.get(String(version.agreement_id)) || []), s]);
  }
  const occurrenceMap = new Map<string, any[]>();
  for (const o of (occurrences || []) as any[]) occurrenceMap.set(String(o.agreement_id), [...(occurrenceMap.get(String(o.agreement_id)) || []), o]);
  let result: CommercialAgreementEntity[] = (agreements || []).map((a: any) => {
    const versionsForAgreement = versionMap.get(String(a.id)) || [];
    const version = versionsForAgreement.sort((x, y) => Number(y.version_number) - Number(x.version_number))[0];
    return {
      id: String(a.id), agreementCode: String(a.agreement_code), customerId: String(a.customer_id), customerName: customerMap.get(String(a.customer_id)) || "Unknown customer",
      name: String(a.name), arrangementType: String(a.arrangement_type), businessDivision: String(a.business_division), serviceId: a.service_id ? String(a.service_id) : undefined,
      projectId: a.project_id ? String(a.project_id) : undefined, responsibleWorkerId: a.responsible_worker_id ? String(a.responsible_worker_id) : undefined,
      startDate: String(a.start_date), endDate: a.end_date ? String(a.end_date) : undefined, status: String(a.status), paymentTermsDays: Number(a.payment_terms_days),
      renewalType: String(a.renewal_type), renewalNoticeDays: Number(a.renewal_notice_days), timezone: String(a.timezone), notes: a.notes ? String(a.notes) : undefined,
      versionId: String(version?.id || ""), versionNumber: Number(version?.version_number || 0),
      components: (componentMap.get(String(a.id)) || []).filter((c: any) => !version || String(c.agreement_version_id) === String(version.id)).map(mapComponent),
      schedules: (scheduleMap.get(String(a.id)) || []).map(mapSchedule), occurrences: (occurrenceMap.get(String(a.id)) || []).map(mapOccurrence),
      createdAt: String(a.created_at), updatedAt: String(a.updated_at),
    } as CommercialAgreementEntity;
  });
  if (options?.search) {
    const q = options.search.toLowerCase();
    result = result.filter((a) => `${a.agreementCode} ${a.name} ${a.customerName}`.toLowerCase().includes(q));
  }
  return result;
}

export async function createAgreement(input: AgreementInput): Promise<{ success: boolean; agreementId?: string; agreementCode?: string; error?: string }> {
  const parsed = agreementSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message || "Invalid agreement" };
  const { supabase, session } = await requireAdminSession();
  const db = supabase as Db;
  const a = parsed.data;
  const { data: createdResult, error } = await db.rpc("create_commercial_agreement_idempotent", {
    p_agreement: {
      customer_id: a.customerId,
      name: a.name.trim(),
      arrangement_type: a.arrangementType,
      business_division: a.businessDivision,
      service_id: a.serviceId || null,
      project_id: a.projectId || null,
      responsible_worker_id: a.responsibleWorkerId || null,
      start_date: a.startDate,
      end_date: a.endDate || null,
      payment_terms_days: a.paymentTermsDays,
      renewal_type: a.renewalType,
      renewal_notice_days: a.renewalNoticeDays,
      timezone: a.timezone,
      notes: a.notes?.trim() || null,
    },
    p_components: a.components.map((c) => ({
      description: c.description.trim(), service_id: c.serviceId || null,
      amount_paise: c.amountPaise, quantity: c.quantity, frequency: c.frequency,
      billing_trigger: c.billingTrigger, anchor_date: c.anchorDate, start_date: c.startDate,
      end_date: c.endDate || null, due_terms_days: c.dueTermsDays, milestone_id: c.milestoneId || null,
    })),
    p_actor_id: session.profile.id,
    p_idempotency_key: a.idempotencyKey || crypto.randomUUID(),
  } as never);
  if (error || !createdResult) return { success: false, error: error?.message || "Could not create agreement." };
  const result = createdResult as { agreement_id?: string; replayed?: boolean };
  const agreementId = result.agreement_id;
  if (!agreementId) return { success: false, error: "Agreement was saved but could not be confirmed." };
  const { data: created, error: lookupError } = await db.from("commercial_agreements").select("id, agreement_code").eq("id", agreementId).single();
  if (lookupError || !created) return { success: false, error: "Agreement was saved but could not be reloaded. Refresh the agreement list." };
  if (!result.replayed) await recordAudit({ action: "CREATE_AGREEMENT", entityType: "AGREEMENT", entityId: String(created.id), metadata: { agreementCode: created.agreement_code } });
  return { success: true, agreementId, agreementCode: String(created.agreement_code) };
}

export async function transitionAgreement(id: string, status: "ACTIVE" | "PAUSED" | "CANCELLED" | "EXPIRED"): Promise<{ success: boolean; error?: string }> {
  const { supabase, session } = await requireAdminSession();
  const db = supabase as Db;
  const { data: existing } = await db.from("commercial_agreements").select("status, agreement_code").eq("id", id).maybeSingle();
  if (!existing) return { success: false, error: "Agreement not found." };
  if (existing.status === "CANCELLED" || existing.status === "EXPIRED") return { success: false, error: "A closed agreement cannot be resumed." };
  if (status === "ACTIVE") {
    const { data: versions } = await db.from("commercial_agreement_versions").select("id").eq("agreement_id", id);
    const versionIds = (versions || []).map((v: { id: string }) => v.id);
    const { count } = versionIds.length
      ? await db.from("agreement_charge_components").select("id", { count: "exact", head: true }).in("agreement_version_id", versionIds).eq("status", "ACTIVE")
      : { count: 0 };
    if (!count) return { success: false, error: "An agreement needs at least one active charge component." };
  }
  const { error } = await db.from("commercial_agreements").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { success: false, error: error.message };
  await db.from("billing_schedules").update({ status: status === "ACTIVE" ? "ACTIVE" : status === "PAUSED" ? "PAUSED" : "COMPLETED", updated_at: new Date().toISOString() }).eq("agreement_id", id);
  await db.from("agreement_history").insert({ agreement_id: id, event_type: status === "ACTIVE" ? "ACTIVATED" : status === "PAUSED" ? "PAUSED" : status === "CANCELLED" ? "CANCELLED" : "EXPIRED", from_status: existing.status, to_status: status, effective_date: new Date().toISOString().slice(0, 10), actor_admin_id: session.profile.id });
  await recordAudit({ action: `AGREEMENT_${status}`, entityType: "AGREEMENT", entityId: id, metadata: { agreementCode: existing.agreement_code } });
  return { success: true };
}

export async function reassignCustomerResponsibility(customerId: string, responsibilityType: "ACQUISITION_OWNER" | "ACCOUNT_MANAGER" | "SALES_REPRESENTATIVE", newWorkerId: string, reason?: string) {
  const { supabase } = await requireAdminSession();
  const { error } = await (supabase as Db).rpc("reassign_customer_responsibility", { p_customer_id: customerId, p_responsibility_type: responsibilityType, p_new_worker_id: newWorkerId, p_reason: reason || null });
  return error ? { success: false, error: error.message } : { success: true };
}

export async function getCustomerResponsibilityHistory(customerId: string) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as Db).from("customer_responsibility_history").select("*").eq("customer_id", customerId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function amendAgreement(id: string, effectiveFrom: string, changeReason: string, name?: string, endDate?: string) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as Db).rpc("amend_commercial_agreement", { p_agreement_id: id, p_effective_from: effectiveFrom, p_change_reason: changeReason, p_name: name || null, p_end_date: endDate || null });
  return error ? { success: false, error: error.message } : { success: true, versionNumber: Number(data) };
}

export async function renewAgreement(id: string, newEndDate?: string) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as Db).rpc("renew_commercial_agreement", { p_agreement_id: id, p_new_end_date: newEndDate || null });
  return error ? { success: false, error: error.message } : { success: true, endDate: String(data) };
}

export async function reassignAgreementOwner(
  agreementId: string,
  newWorkerId: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, session } = await requireAdminSession();
  const db = supabase as Db;

  const { data: wrk } = await db.from("workers").select("id, status").eq("id", newWorkerId).maybeSingle();
  if (!wrk || wrk.status !== "ACTIVE") {
    return { success: false, error: "An agreement owner must be an active worker." };
  }

  const { data: ag } = await db
    .from("commercial_agreements")
    .select("id, responsible_worker_id, agreement_code")
    .eq("id", agreementId)
    .maybeSingle();

  if (!ag) return { success: false, error: "Agreement not found." };

  const { error } = await db
    .from("commercial_agreements")
    .update({ responsible_worker_id: newWorkerId, updated_at: new Date().toISOString() })
    .eq("id", agreementId);

  if (error) return { success: false, error: error.message };

  await db.from("agreement_history").insert({
    agreement_id: agreementId,
    event_type: "AMENDED",
    effective_date: new Date().toISOString().slice(0, 10),
    metadata: {
      change: "responsible_worker_id",
      previous_worker_id: ag.responsible_worker_id,
      new_worker_id: newWorkerId,
      reason: reason?.trim() || null,
    },
    actor_admin_id: session.profile.id,
  });

  await recordAudit({
    action: "REASSIGN_AGREEMENT_OWNER",
    entityType: "AGREEMENT",
    entityId: agreementId,
    metadata: { agreementCode: ag.agreement_code, previousWorkerId: ag.responsible_worker_id, newWorkerId, reason },
  });

  return { success: true };
}

export async function processDueAgreementBilling(): Promise<{ success: boolean; generated: number; error?: string }> {
  const { supabase, session } = await requireAdminSession();
  const db = supabase as Db;
  const { data, error } = await db.rpc("process_due_billing_schedules", { p_now: new Date().toISOString().slice(0, 10), p_limit: 100 });
  if (error) return { success: false, generated: 0, error: error.message };
  const generated = Number(data || 0);
  await recordAudit({ action: "PROCESS_DUE_AGREEMENT_BILLING", entityType: "AGREEMENT", metadata: { generated, actor: session.profile.email } });
  return { success: true, generated };
}

export async function invoiceBillingOccurrence(occurrenceId: string): Promise<{ success: boolean; invoiceId?: string; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as Db).rpc("invoice_from_billing_occurrence", { p_occurrence_id: occurrenceId });
  if (error || !data) return { success: false, error: error?.message || "Could not create invoice from occurrence." };
  await recordAudit({ action: "INVOICE_BILLING_OCCURRENCE", entityType: "BILLING_OCCURRENCE", entityId: occurrenceId, metadata: { invoiceId: data } });
  return { success: true, invoiceId: String(data) };
}

export async function getBillingExecutionJobs(limit = 15) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as Db)
    .from("billing_execution_jobs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as {
    id: string;
    job_type: string;
    status: string;
    processed_count: number | null;
    error_message: string | null;
    started_at: string;
    completed_at: string | null;
  }[];
}

export async function getAgreementMetrics() {
  const agreements = await getAgreements();
  const active = agreements.filter((a) => a.status === "ACTIVE");
  const monthlyRunRate = active.flatMap((a) => a.components).filter((c) => c.frequency === "MONTHLY" && c.status === "ACTIVE").reduce((sum, c) => sum + c.amountPaise * c.quantity, 0);
  const annualRunRate = active.flatMap((a) => a.components).filter((c) => c.frequency === "YEARLY" && c.status === "ACTIVE").reduce((sum, c) => sum + c.amountPaise * c.quantity, 0);
  const occurrences = agreements.flatMap((a) => a.occurrences).filter((o) => o.state === "ELIGIBLE");
  return { activeAgreements: active.length, activeSubscriptions: active.filter((a) => a.arrangementType === "SAAS").length, monthlyRunRatePaise: monthlyRunRate, annualRunRatePaise: annualRunRate, upcomingCharges: occurrences.length, upcomingChargesPaise: occurrences.reduce((sum, o) => sum + o.amountPaise, 0), expiredAgreements: agreements.filter((a) => a.status === "EXPIRED").length };
}
