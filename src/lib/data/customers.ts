"use server";

import { z } from "zod";
import type { CustomerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

type BusinessDivisionCode = "WEB_DEV" | "DIGITAL_MKT";

const customerSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  contactPerson: z.string().min(2, "Contact person name is required"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.string().email("Valid email address is required"),
  billingAddress: z.string().min(5, "Billing address is required"),
  gstin: z.string().optional(),
  businessDivisions: z
    .array(z.enum(["WEB_DEV", "DIGITAL_MKT"]))
    .min(1, "Select at least one business division"),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
  notes: z.string().optional(),
  whatsapp: z.string().optional(),
  country: z.string().optional(),
  stateRegion: z.string().optional(),
  postalCode: z.string().optional(),
  acquisitionSource: z.string().optional(),
  originalAcquisitionOwnerId: z.string().uuid().optional(),
  accountManagerId: z.string().uuid().optional(),
  salesRepresentativeId: z.string().uuid().optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export type CustomerInput = z.infer<typeof customerSchema>;

function mapCustomerRow(
  row: Record<string, unknown>,
  divisions: BusinessDivisionCode[]
): CustomerEntity {
  const primaryDiv = (row.business_division as BusinessDivisionCode) || "WEB_DEV";
  return {
    id: String(row.id),
    code: String(row.code),
    companyName: String(row.company_name),
    contactPerson: String(row.contact_person),
    phone: String(row.phone),
    email: String(row.email),
    billingAddress: String(row.billing_address),
    gstin: row.gstin ? String(row.gstin) : undefined,
    businessDivisions: divisions.length > 0 ? divisions : [primaryDiv],
    status: (row.status || "ACTIVE") as CustomerEntity["status"],
    notes: row.notes ? String(row.notes) : undefined,
    whatsapp: row.whatsapp ? String(row.whatsapp) : undefined,
    country: row.country ? String(row.country) : undefined,
    stateRegion: row.state_region ? String(row.state_region) : undefined,
    postalCode: row.postal_code ? String(row.postal_code) : undefined,
    acquisitionSource: row.acquisition_source ? String(row.acquisition_source) : undefined,
    originalAcquisitionOwnerId: row.original_acquisition_owner_id ? String(row.original_acquisition_owner_id) : undefined,
    accountManagerId: row.account_manager_id ? String(row.account_manager_id) : undefined,
    salesRepresentativeId: row.sales_representative_id ? String(row.sales_representative_id) : undefined,
    customFields: (row.custom_fields as Record<string, unknown> | null) || undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function getCustomers(options?: {
  search?: string;
  query?: string;
  division?: "WEB_DEV" | "DIGITAL_MKT" | "ALL" | "COMBINED";
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL";
  sortField?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}): Promise<{ customers: CustomerEntity[]; total: number; totalPages: number }> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("customers")
    .select("*")
    .order("created_at", { ascending: false });

  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch customers: ${error.message}`);
  }

  const { data: divRows } = await supabase
    .from("customer_business_divisions")
    .select("customer_id, division_code");

  const divMap = new Map<string, ("WEB_DEV" | "DIGITAL_MKT")[]>();
  for (const d of (divRows || []) as { customer_id: string; division_code: "WEB_DEV" | "DIGITAL_MKT" }[]) {
    const arr = divMap.get(d.customer_id) || [];
    arr.push(d.division_code);
    divMap.set(d.customer_id, arr);
  }

  let list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapCustomerRow(r, divMap.get(String(r.id)) || [])
  );

  if (options?.division && options.division !== "ALL" && options.division !== "COMBINED") {
    list = list.filter((c) => c.businessDivisions.includes(options.division as "WEB_DEV" | "DIGITAL_MKT"));
  }

  const searchTerm = options?.search || options?.query;
  if (searchTerm) {
    const q = searchTerm.toLowerCase();
    list = list.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q)
    );
  }

  const total = list.length;
  const page = options?.page || 1;
  const limit = options?.limit || 50;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const paginated = list.slice(start, start + limit);

  return { customers: paginated, total, totalPages };
}

export async function getCustomerById(id: string): Promise<CustomerEntity | null> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch customer: ${error.message}`);
  }
  if (!data) return null;

  const { data: divRows } = await supabase
    .from("customer_business_divisions")
    .select("division_code")
    .eq("customer_id", id);

  const divs = ((divRows || []) as { division_code: BusinessDivisionCode }[]).map(
    (d) => d.division_code
  );
  return mapCustomerRow(data as Record<string, unknown>, divs);
}

export async function checkCustomerDuplicate(
  companyName: string,
  email: string,
  excludeId?: string
): Promise<{ isDuplicate: boolean; reason?: string }> {
  const { supabase } = await requireAdminSession();
  let query = supabase
    .from("customers")
    .select("id, company_name, email")
    .neq("status", "ARCHIVED");

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data } = await query;
  const rows = (data || []) as { id: string; company_name: string; email: string }[];

  if (rows.some((r) => r.email.toLowerCase() === email.trim().toLowerCase())) {
    return { isDuplicate: true, reason: "A customer with this email already exists." };
  }
  if (rows.some((r) => r.company_name.toLowerCase() === companyName.trim().toLowerCase())) {
    return { isDuplicate: true, reason: "A customer with this company name already exists." };
  }
  return { isDuplicate: false };
}

export async function createCustomer(
  input: CustomerInput
): Promise<{ success: boolean; customer?: CustomerEntity; error?: string; warning?: string }> {
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { supabase } = await requireAdminSession();
  const dup = await checkCustomerDuplicate(parsed.data.companyName, parsed.data.email);
  if (dup.isDuplicate) {
    return { success: false, error: dup.reason };
  }

  const primaryDivision = parsed.data.businessDivisions[0];

  const { data, error } = await supabase
    .from("customers")
    .insert({
      company_name: parsed.data.companyName.trim(),
      contact_person: parsed.data.contactPerson.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      billing_address: parsed.data.billingAddress.trim(),
      gstin: parsed.data.gstin?.trim() || null,
      business_division: primaryDivision,
      status: "ACTIVE",
      notes: parsed.data.notes?.trim() || null,
      whatsapp: parsed.data.whatsapp?.trim() || null,
      country: parsed.data.country?.trim() || null,
      state_region: parsed.data.stateRegion?.trim() || null,
      postal_code: parsed.data.postalCode?.trim() || null,
      acquisition_source: parsed.data.acquisitionSource?.trim() || null,
      original_acquisition_owner_id: parsed.data.originalAcquisitionOwnerId || null,
      account_manager_id: parsed.data.accountManagerId || null,
      sales_representative_id: parsed.data.salesRepresentativeId || null,
      custom_fields: parsed.data.customFields || {},
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to create customer." };
  }

  const customerId = String((data as { id: string }).id);
  await supabase.from("customer_business_divisions").insert(
    parsed.data.businessDivisions.map((d) => ({
      customer_id: customerId,
      division_code: d,
    })) as never
  );

  await recordAudit({
    action: "CREATE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: customerId,
    metadata: { code: String((data as { code: string }).code), companyName: parsed.data.companyName },
  });

  return {
    success: true,
    customer: mapCustomerRow(data as Record<string, unknown>, parsed.data.businessDivisions),
  };
}

export async function updateCustomer(
  id: string,
  input: Partial<CustomerInput>
): Promise<{ success: boolean; customer?: CustomerEntity; error?: string }> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.companyName !== undefined) patch.company_name = input.companyName.trim();
  if (input.contactPerson !== undefined) patch.contact_person = input.contactPerson.trim();
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.email !== undefined) patch.email = input.email.trim().toLowerCase();
  if (input.billingAddress !== undefined) patch.billing_address = input.billingAddress.trim();
  if (input.gstin !== undefined) patch.gstin = input.gstin.trim() || null;
  if (input.notes !== undefined) patch.notes = input.notes.trim() || null;
  if (input.whatsapp !== undefined) patch.whatsapp = input.whatsapp.trim() || null;
  if (input.country !== undefined) patch.country = input.country.trim() || null;
  if (input.stateRegion !== undefined) patch.state_region = input.stateRegion.trim() || null;
  if (input.postalCode !== undefined) patch.postal_code = input.postalCode.trim() || null;
  if (input.acquisitionSource !== undefined) patch.acquisition_source = input.acquisitionSource.trim() || null;
  if (input.originalAcquisitionOwnerId !== undefined) patch.original_acquisition_owner_id = input.originalAcquisitionOwnerId || null;
  if (input.accountManagerId !== undefined) patch.account_manager_id = input.accountManagerId || null;
  if (input.salesRepresentativeId !== undefined) patch.sales_representative_id = input.salesRepresentativeId || null;
  if (input.customFields !== undefined) patch.custom_fields = input.customFields;
  if (input.businessDivisions && input.businessDivisions.length > 0) {
    patch.business_division = input.businessDivisions[0];
  }

  const { data, error } = await supabase
    .from("customers")
    .update(patch as never)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Customer not found." };
  }

  if (input.businessDivisions && input.businessDivisions.length > 0) {
    await supabase.from("customer_business_divisions").delete().eq("customer_id", id);
    await supabase.from("customer_business_divisions").insert(
      input.businessDivisions.map((d) => ({
        customer_id: id,
        division_code: d,
      })) as never
    );
  }

  await recordAudit({
    action: "UPDATE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: id,
    metadata: { updatedFields: Object.keys(input) },
  });

  const updated = await getCustomerById(id);
  return { success: true, customer: updated || undefined };
}

export async function archiveCustomer(id: string): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("customers")
    .update({ status: "ARCHIVED", updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "ARCHIVE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: id,
  });

  return { success: true };
}

export async function restoreCustomer(id: string): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("customers")
    .update({ status: "ACTIVE", updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "RESTORE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: id,
  });

  return { success: true };
}
