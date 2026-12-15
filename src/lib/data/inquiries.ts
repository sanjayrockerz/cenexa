"use server";

import type { InquiryEntity, LeadEntity, CustomerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createLead } from "./leads";
import { createCustomer } from "./customers";
import { z } from "zod";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

const inquiryListSchema = z.object({
  query: z.string().max(200).optional(),
  status: z.enum(["ALL", "NEW", "CONVERTED"]).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export type InquiryListOptions = z.infer<typeof inquiryListSchema>;

function mapInquiry(r: Record<string, unknown>): InquiryEntity {
  return {
    id: String(r.id),
    name: String(r.name || r.full_name || ""),
    businessName: r.business_name ? String(r.business_name) : r.company_name ? String(r.company_name) : undefined,
    phone: String(r.phone || ""),
    email: String(r.email || ""),
    country: r.country ? String(r.country) : undefined,
    services: Array.isArray(r.services) ? r.services.map(String) : r.service_interest ? [String(r.service_interest)] : [],
    budgetRange: r.budget_range ? String(r.budget_range) : undefined,
    message: r.message ? String(r.message) : undefined,
    status: String(r.status || "NEW") as InquiryEntity["status"],
    createdAt: String(r.created_at),
  };
}

/** Authorized, filtered inquiry page; the submission timestamp is the date basis. */
export async function getInquiryPage(input: InquiryListOptions = {}): Promise<{ inquiries: InquiryEntity[]; total: number; totalPages: number }> {
  const options = inquiryListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1;
  const limit = options.limit || 20;
  const rawSearch = (options.query || "").trim();
  const search = rawSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (rawSearch && !search) return { inquiries: [], total: 0, totalPages: 1 };
  let query = supabase.from("customer_inquiries").select("*", { count: "exact" })
    .order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.status === "NEW") query = query.eq("status", "NEW");
  if (options.status === "CONVERTED") query = query.in("status", ["CONVERTED_LEAD", "CONVERTED_CUSTOMER"]);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(`name.ilike.${pattern},business_name.ilike.${pattern},phone.ilike.${pattern},email.ilike.${pattern},message.ilike.${pattern}`);
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch inquiries: ${error.message}`);
  const total = count ?? 0;
  return { inquiries: ((data || []) as Record<string, unknown>[]).map(mapInquiry), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getInquiriesForExport(input: InquiryListOptions = {}): Promise<InquiryEntity[]> {
  const first = await getInquiryPage({ ...input, page: 1, limit: 200 });
  const result = [...first.inquiries];
  for (let page = 2; page <= first.totalPages; page += 1) {
    result.push(...(await getInquiryPage({ ...input, page, limit: 200 })).inquiries);
  }
  return result;
}

export async function getInquiries(): Promise<InquiryEntity[]> {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("customer_inquiries")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Failed to fetch inquiries: ${error.message}`);

  return ((data || []) as Record<string, unknown>[]).map(mapInquiry);
}

export async function createInquiry(input: {
  submissionId: string;
  fullName: string;
  companyName?: string;
  phone: string;
  email: string;
  country: string;
  budgetRange?: string;
  services: string[];
  serviceInterest: string;
  message?: string;
}): Promise<InquiryEntity> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database unavailable: cannot store inquiry.");
  }

  const { data: existing } = await supabase
    .from("customer_inquiries")
    .select("*")
    .eq("id", input.submissionId)
    .maybeSingle();
  if (existing) return mapInquiry(existing as Record<string, unknown>);

  const { data, error } = await supabase
    .from("customer_inquiries")
    .insert({
      id: input.submissionId,
      name: input.fullName,
      business_name: input.companyName || null,
      phone: input.phone,
      email: input.email,
      country: input.country,
      budget_range: input.budgetRange || null,
      services: input.services,
      message: input.message || null,
      status: "NEW",
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      const { data: duplicate } = await supabase.from("customer_inquiries").select("*").eq("id", input.submissionId).maybeSingle();
      if (duplicate) return mapInquiry(duplicate as Record<string, unknown>);
    }
    throw new Error(error?.message || "Failed to save inquiry.");
  }

  return mapInquiry(data as Record<string, unknown>);
}

export async function convertInquiryToLead(inquiryId: string): Promise<LeadEntity | null> {
  const { supabase } = await requireAdminSession();
  const list = await getInquiries();
  const inq = list.find((i) => i.id === inquiryId);
  if (!inq) return null;
  if (!inq.email?.trim()) {
    throw new Error("Customer conversion requires a real email address; confirm it before converting this inquiry.");
  }

  const lead = await createLead({
    name: inq.name,
    company: inq.businessName || inq.name,
    phone: inq.phone,
    email: inq.email,
    source: "WEBSITE_FORM",
    businessDivision: "WEB_DEV",
    estimatedValuePaise: 0,
    remarks: inq.message,
  });

  await supabase
    .from("customer_inquiries")
    .update({ status: "CONVERTED_LEAD", converted_lead_id: lead.id } as never)
    .eq("id", inquiryId);

  return lead;
}

export async function convertInquiryToCustomer(inquiryId: string): Promise<CustomerEntity | null> {
  const { supabase } = await requireAdminSession();
  const list = await getInquiries();
  const inq = list.find((i) => i.id === inquiryId);
  if (!inq) return null;

  const res = await createCustomer({
    companyName: inq.businessName || inq.name,
    contactPerson: inq.name,
    phone: inq.phone,
    email: inq.email.trim(),
    billingAddress: "Pending address confirmation",
    businessDivisions: ["WEB_DEV"],
    notes: inq.message,
  });

  if (!res.success || !res.customer) return null;

  await supabase
    .from("customer_inquiries")
    .update({ status: "CONVERTED_CUSTOMER", converted_customer_id: res.customer.id } as never)
    .eq("id", inquiryId);

  return res.customer;
}
