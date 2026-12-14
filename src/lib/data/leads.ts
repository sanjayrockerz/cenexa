"use server";

import type { LeadEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";
import { z } from "zod";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

const leadListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  stage: z.enum(["ALL", "NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"]).optional(),
  query: z.string().max(200).optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type LeadListOptions = z.infer<typeof leadListSchema>;

function mapLead(r: Record<string, unknown>): LeadEntity {
  return { id: String(r.id), leadCode: String(r.lead_code || ""), name: String(r.name || r.contact_name || ""), company: String(r.company || r.company_name || ""), phone: String(r.phone || ""), email: r.email ? String(r.email) : undefined, source: String(r.source || "DIRECT"), businessDivision: String(r.business_division || "WEB_DEV") as LeadEntity["businessDivision"], stage: String(r.stage || "NEW") as LeadEntity["stage"], estimatedValuePaise: Number(r.estimated_value_paise || 0), nextFollowUpDate: r.next_follow_up_date ? String(r.next_follow_up_date) : undefined, remarks: r.remarks ? String(r.remarks) : r.notes ? String(r.notes) : undefined, assignedWorkerId: r.assigned_worker_id ? String(r.assigned_worker_id) : undefined, convertedCustomerId: r.converted_customer_id ? String(r.converted_customer_id) : undefined, createdAt: String(r.created_at) };
}

export async function getLeadPage(input: LeadListOptions = {}): Promise<{ leads: LeadEntity[]; total: number; totalPages: number }> {
  const options = leadListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { leads: [], total: 0, totalPages: 1 };
  let query = supabase.from("leads").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.stage && options.stage !== "ALL") query = query.eq("stage", options.stage);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(`lead_code.ilike.${pattern},name.ilike.${pattern},company.ilike.${pattern},phone.ilike.${pattern},email.ilike.${pattern},remarks.ilike.${pattern}`);
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch leads: ${error.message}`);
  const total = count ?? 0;
  return { leads: ((data || []) as Record<string, unknown>[]).map(mapLead), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

type LeadExportRow = Pick<LeadEntity, "leadCode" | "name" | "company" | "phone" | "email" | "source" | "businessDivision" | "stage" | "estimatedValuePaise" | "nextFollowUpDate" | "createdAt">;
export async function getLeadsForExport(input: LeadListOptions = {}): Promise<LeadExportRow[]> {
  const first = await getLeadPage({ ...input, page: 1, limit: 200 });
  const result = [...first.leads];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getLeadPage({ ...input, page, limit: 200 })).leads);
  return result.map(({ leadCode, name, company, phone, email, source, businessDivision, stage, estimatedValuePaise, nextFollowUpDate, createdAt }) => ({ leadCode, name, company, phone, email, source, businessDivision, stage, estimatedValuePaise, nextFollowUpDate, createdAt }));
}

export async function getLeads(
  stageOrDivisionFilter?: LeadEntity["stage"] | LeadEntity["businessDivision"] | "ALL" | "COMBINED",
  divisionFilter?: LeadEntity["businessDivision"] | "ALL" | "COMBINED"
): Promise<LeadEntity[]> {
  const { supabase } = await requireAdminSession();

  let stage: string | undefined;
  let div: string | undefined = divisionFilter;

  if (
    stageOrDivisionFilter === "COMBINED" ||
    stageOrDivisionFilter === "WEB_DEV" ||
    stageOrDivisionFilter === "DIGITAL_MKT"
  ) {
    div = stageOrDivisionFilter;
  } else if (stageOrDivisionFilter && stageOrDivisionFilter !== "ALL") {
    stage = stageOrDivisionFilter;
  }

  let query = supabase.from("leads").select("*").order("created_at", { ascending: false });
  if (stage) query = query.eq("stage", stage);
  if (div && div !== "ALL" && div !== "COMBINED") {
    query = query.eq("business_division", div);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch leads: ${error.message}`);

  return ((data || []) as Record<string, unknown>[]).map(mapLead);
}

export async function createLead(input: {
  name: string;
  company: string;
  phone: string;
  email?: string;
  source: string;
  businessDivision: LeadEntity["businessDivision"];
  stage?: LeadEntity["stage"];
  estimatedValuePaise: number;
  nextFollowUpDate?: string;
  remarks?: string;
}): Promise<LeadEntity> {
  const { supabase } = await requireAdminSession();
  const leadCode = await generateNextCode(supabase, "leads", "lead_code", "LED-");

  const { data, error } = await supabase
    .from("leads")
    .insert({
      lead_code: leadCode,
      name: input.name,
      company: input.company,
      phone: input.phone,
      email: input.email || null,
      source: input.source,
      business_division: input.businessDivision,
      estimated_value_paise: input.estimatedValuePaise,
      stage: input.stage || "NEW",
      next_follow_up_date: input.nextFollowUpDate || null,
      remarks: input.remarks || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create lead.");

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "CREATE_LEAD", entityType: "LEAD", entityId: id });
  const all = await getLeads();
  return all.find((l) => l.id === id)!;
}

export async function updateLeadStage(
  id: string,
  stage: LeadEntity["stage"]
): Promise<LeadEntity | null> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("leads")
    .update({ stage } as never)
    .eq("id", id);

  if (error) throw new Error(error.message);
  await recordAudit({ action: "UPDATE_LEAD_STAGE", entityType: "LEAD", entityId: id, metadata: { stage } });
  const all = await getLeads();
  return all.find((l) => l.id === id) || null;
}

export async function updateLead(
  id: string,
  input: {
    name: string;
    company: string;
    phone: string;
    email?: string;
    source: string;
    businessDivision: LeadEntity["businessDivision"];
    stage: LeadEntity["stage"];
    estimatedValuePaise: number;
    nextFollowUpDate?: string;
    remarks?: string;
    callNote?: string;
    callLogType?: "CALL" | "MESSAGE" | "NOTE";
    assignedWorkerId?: string | null;
  }
): Promise<LeadEntity | null> {
  if (!input.name.trim() || !input.company.trim() || !input.phone.trim()) {
    throw new Error("Lead name, company, and phone are required.");
  }
  if (!Number.isInteger(input.estimatedValuePaise) || input.estimatedValuePaise < 0) {
    throw new Error("Estimated value must be a non-negative integer in paise.");
  }

  const { session, supabase } = await requireAdminSession();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const logTag = input.callLogType || "CALL";
  const baseRemarks = input.remarks?.trim() || "";
  const callLine = input.callNote?.trim() ? `[${dateStamp} ${logTag}] ${input.callNote.trim()}` : "";
  const combinedRemarks = [callLine, baseRemarks].filter(Boolean).join("\n") || null;

  const patch: Record<string, unknown> = {
    name: input.name.trim(),
    company: input.company.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    source: input.source.trim() || "DIRECT",
    business_division: input.businessDivision,
    stage: input.stage,
    estimated_value_paise: input.estimatedValuePaise,
    next_follow_up_date: input.nextFollowUpDate || null,
    remarks: combinedRemarks,
  };
  if (input.assignedWorkerId !== undefined) {
    patch.assigned_worker_id = input.assignedWorkerId || null;
  }

  const { error } = await supabase
    .from("leads")
    .update(patch as never)
    .eq("id", id);

  if (error) throw new Error(`Failed to update lead: ${error.message}`);

  await recordAudit({
    action: "UPDATE_LEAD",
    entityType: "LEAD",
    entityId: id,
    metadata: {
      actor: session.profile.email,
      stage: input.stage,
      nextFollowUpDate: input.nextFollowUpDate || null,
      callLogType: logTag,
      callNote: input.callNote?.trim() || null,
      assignedWorkerId: input.assignedWorkerId ?? undefined,
    },
  });

  const all = await getLeads();
  return all.find((l) => l.id === id) || null;
}

export async function convertLeadToCustomer(_leadId: string): Promise<never> {
  void _leadId;
  await requireAdminSession();
  throw new Error(
    "Lead conversion is paused until it can be made atomic. No customer or lead record was changed. Create the customer from Customers and keep this lead as historical context."
  );
}
