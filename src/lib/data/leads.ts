"use server";

import type { LeadEntity, CustomerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { createCustomer } from "./customers";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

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

  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    leadCode: String(r.lead_code || ""),
    name: String(r.name || r.contact_name || ""),
    company: String(r.company || r.company_name || ""),
    phone: String(r.phone || ""),
    email: r.email ? String(r.email) : undefined,
    source: String(r.source || "DIRECT"),
    businessDivision: String(r.business_division || "WEB_DEV") as LeadEntity["businessDivision"],
    stage: String(r.stage || "NEW") as LeadEntity["stage"],
    estimatedValuePaise: Number(r.estimated_value_paise || 0),
    nextFollowUpDate: r.next_follow_up_date ? String(r.next_follow_up_date) : undefined,
    remarks: r.remarks ? String(r.remarks) : r.notes ? String(r.notes) : undefined,
    assignedWorkerId: r.assigned_worker_id ? String(r.assigned_worker_id) : undefined,
    convertedCustomerId: r.converted_customer_id ? String(r.converted_customer_id) : undefined,
    createdAt: String(r.created_at),
  }));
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

export async function convertLeadToCustomer(leadId: string): Promise<CustomerEntity | null> {
  const { supabase } = await requireAdminSession();
  const { data: leadRow, error: leadErr } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .maybeSingle();
  if (leadErr || !leadRow) return null;
  const row = leadRow as Record<string, unknown>;

  if (row.converted_customer_id) {
    const existing = await import("./customers").then((m) => m.getCustomerById(String(row.converted_customer_id)));
    if (existing) return existing;
  }

  const email = row.email ? String(row.email).trim() : "";
  if (!email) {
    throw new Error("Customer conversion requires a real email address; confirm it before converting this lead.");
  }

  const res = await createCustomer({
    companyName: row.company ? String(row.company) : String(row.name),
    contactPerson: String(row.name),
    phone: String(row.phone),
    email,
    billingAddress: "Pending address confirmation",
    businessDivisions: [String(row.business_division) as "WEB_DEV" | "DIGITAL_MKT"],
    acquisitionSource: row.source ? String(row.source) : undefined,
    originalAcquisitionOwnerId: row.assigned_worker_id ? String(row.assigned_worker_id) : undefined,
    notes: row.remarks ? String(row.remarks) : undefined,
  });

  if (!res.success || !res.customer) return null;
  await supabase
    .from("leads")
    .update({ stage: "WON", converted_customer_id: res.customer.id } as never)
    .eq("id", leadId);
  await recordAudit({
    action: "CONVERT_LEAD_TO_CUSTOMER",
    entityType: "LEAD",
    entityId: leadId,
    metadata: { customerId: res.customer.id, customerCode: res.customer.code },
  });
  return res.customer;
}
