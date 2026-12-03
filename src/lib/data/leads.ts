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

export async function convertLeadToCustomer(leadId: string): Promise<CustomerEntity | null> {
  const leads = await getLeads();
  const lead = leads.find((l) => l.id === leadId);
  if (!lead) return null;
  if (!lead.email?.trim()) {
    throw new Error("Customer conversion requires a real email address; confirm it before converting this lead.");
  }

  const res = await createCustomer({
    companyName: lead.company || lead.name,
    contactPerson: lead.name,
    phone: lead.phone,
    email: lead.email.trim(),
    billingAddress: "Pending address confirmation",
    businessDivisions: [lead.businessDivision],
    notes: lead.remarks,
  });

  if (!res.success || !res.customer) return null;
  await updateLeadStage(leadId, "WON");
  return res.customer;
}
