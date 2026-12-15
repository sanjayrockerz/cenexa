"use server";

import { z } from "zod";
import type { CustomerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

type BusinessDivisionCode = "WEB_DEV" | "DIGITAL_MKT";

const customerSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  contactPerson: z.string().min(2, "Contact person name is required"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().email("Valid email address is required").optional()
  ),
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
  referralPartnerId: z.string().uuid().optional(),
  referralPartnerName: z.string().optional(),
  referralPartnerPhone: z.string().optional(),
  referralPartnerEmail: z.string().email().optional().or(z.literal("")),
  referrerCustomerId: z.string().uuid().optional(),
  commissionType: z.enum(["PERCENTAGE", "FLAT"]).optional(),
  commissionValue: z.number().positive().optional(),
  commissionPolicy: z.enum(["FIRST_ORDER", "RECURRING", "CAPPED"]).optional(),
  commissionCapPaise: z.number().int().positive().optional(),
  referralEffectiveFrom: z.string().optional(),
  referralEffectiveTo: z.string().optional(),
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
    email: row.email ? String(row.email) : undefined,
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
  dateFrom?: string;
  dateTo?: string;
}): Promise<{ customers: CustomerEntity[]; total: number; totalPages: number }> {
  const startedAt = performance.now();
  const { supabase } = await requireAdminSession();

  const page = Math.max(1, Math.floor(options?.page || 1));
  const limit = Math.min(200, Math.max(1, Math.floor(options?.limit || 50)));
  const start = (page - 1) * limit;
  const sortColumns: Record<string, string> = {
    companyName: "company_name", createdAt: "created_at", code: "code", contactPerson: "contact_person", status: "status", phone: "phone",
  };
  let divisionCustomerIds: string[] | undefined;
  if (options?.division && options.division !== "ALL" && options.division !== "COMBINED") {
    const { data: matches, error: divisionError } = await supabase
      .from("customer_business_divisions")
      .select("customer_id")
      .eq("division_code", options.division);
    if (divisionError) throw new Error(`Failed to filter customers by division: ${divisionError.message}`);
    divisionCustomerIds = [...new Set((matches || []).map((row) => String(row.customer_id)))];
    if (divisionCustomerIds.length === 0) return { customers: [], total: 0, totalPages: 1 };
  }

  let query = supabase
    .from("customers")
    .select("id, code, company_name, contact_person, phone, email, billing_address, gstin, business_division, status, notes, whatsapp, country, state_region, postal_code, acquisition_source, original_acquisition_owner_id, account_manager_id, sales_representative_id, custom_fields, created_at, updated_at", { count: "exact" })
    .order(sortColumns[options?.sortField || ""] || "created_at", { ascending: options?.sortOrder === "asc" })
    .order("id", { ascending: true });

  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }
  if (divisionCustomerIds) query = query.in("id", divisionCustomerIds);
  const dateBounds = toBusinessTimestampBounds({ from: options?.dateFrom, to: options?.dateTo });
  if (dateBounds.from) query = query.gte("created_at", dateBounds.from);
  if (dateBounds.toExclusive) query = query.lt("created_at", dateBounds.toExclusive);
  const searchInput = (options?.search || options?.query || "").trim();
  const rawSearch = searchInput.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (searchInput && !rawSearch) return { customers: [], total: 0, totalPages: 1 };
  if (rawSearch) {
    const pattern = `%${rawSearch}%`;
    query = query.or(`company_name.ilike.${pattern},contact_person.ilike.${pattern},code.ilike.${pattern},phone.ilike.${pattern},email.ilike.${pattern}`);
  }
  query = query.range(start, start + limit - 1);

  const { data: rows, error, count } = await query;
  if (error) {
    throw new Error(`Failed to fetch customers: ${error.message}`);
  }

  const rowIds = (rows || []).map((row) => String(row.id));
  const { data: divRows, error: divisionError } = rowIds.length
    ? await supabase.from("customer_business_divisions").select("customer_id, division_code").in("customer_id", rowIds)
    : { data: [], error: null };
  if (divisionError) throw new Error(`Failed to load customer divisions: ${divisionError.message}`);

  const divMap = new Map<string, ("WEB_DEV" | "DIGITAL_MKT")[]>();
  for (const d of (divRows || []) as { customer_id: string; division_code: "WEB_DEV" | "DIGITAL_MKT" }[]) {
    const arr = divMap.get(d.customer_id) || [];
    arr.push(d.division_code);
    divMap.set(d.customer_id, arr);
  }

  const list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapCustomerRow(r, divMap.get(String(r.id)) || [])
  );
  const total = count ?? list.length;
  if (process.env.PERF_DIAGNOSTICS === "1") console.info("[perf:customers]", JSON.stringify({ stage: "list", durationMs: Math.round(performance.now() - startedAt), rowCount: list.length, total, hasSearch: Boolean(options?.search || options?.query), hasDivisionFilter: Boolean(divisionCustomerIds) }));
  return { customers: list, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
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

export async function getCustomersForExport(options: {
  query?: string;
  division?: "WEB_DEV" | "DIGITAL_MKT" | "COMBINED";
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL";
  dateFrom?: string;
  dateTo?: string;
}): Promise<CustomerEntity[]> {
  const first = await getCustomers({ ...options, page: 1, limit: 200 });
  const pages = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
    getCustomers({ ...options, page: index + 2, limit: 200 })
  ));
  return [...first.customers, ...pages.flatMap((page) => page.customers)];
}

export async function getCustomerDirectoryMetrics(division: "WEB_DEV" | "DIGITAL_MKT" | "COMBINED" = "COMBINED") {
  const startedAt = performance.now();
  const { supabase } = await requireAdminSession();
  let allowedIds: Set<string> | undefined;
  if (division !== "COMBINED") {
    const { data: rows, error } = await supabase.from("customer_business_divisions").select("customer_id").eq("division_code", division);
    if (error) throw new Error(`Failed to load customer divisions: ${error.message}`);
    allowedIds = new Set((rows || []).map((row) => String(row.customer_id)));
  }
  const monthStart = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()).slice(0, 7) + "-01";
  const applyScope = <T extends { in(column: "id", values: string[]): T }>(query: T) => allowedIds ? query.in("id", [...allowedIds]) : query;
  const applyDivisionToInvoices = <T extends { in(column: "customer_id", values: string[]): T }>(query: T) => allowedIds ? query.in("customer_id", [...allowedIds]) : query;
  const [totalResult, activeResult, newResult, pendingResult] = await Promise.all([
    applyScope(supabase.from("customers").select("id", { count: "exact", head: true })),
    applyScope(supabase.from("customers").select("id", { count: "exact", head: true }).eq("status", "ACTIVE")),
    applyScope(supabase.from("customers").select("id", { count: "exact", head: true }).gte("created_at", `${monthStart}T00:00:00+05:30`)),
    applyDivisionToInvoices(supabase.from("invoices").select("customer_id").gt("balance_paise", 0).not("status", "in", '("DRAFT","CANCELLED")')),
  ]);
  for (const result of [totalResult, activeResult, newResult, pendingResult]) {
    if (result.error) throw new Error(`Failed to load customer metrics: ${result.error.message}`);
  }
  const pendingIds = new Set((pendingResult.data || []).map((row) => String(row.customer_id)));
  const metrics = {
    total: totalResult.count || 0,
    active: activeResult.count || 0,
    newThisMonth: newResult.count || 0,
    paymentPending: pendingIds.size,
  };
  if (process.env.PERF_DIAGNOSTICS === "1") console.info("[perf:customers]", JSON.stringify({ stage: "metrics", durationMs: Math.round(performance.now() - startedAt), division, ...metrics }));
  return metrics;
}

export async function checkCustomerDuplicate(
  companyName: string,
  email?: string,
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
  const rows = (data || []) as { id: string; company_name: string; email: string | null }[];

  if (email && rows.some((r) => r.email && r.email.toLowerCase() === email.trim().toLowerCase())) {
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

  if (parsed.data.acquisitionSource === "REFERRAL") {
    const rpcClient = supabase as unknown as {
      rpc: (functionName: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    };
    const { data: customerId, error: referralError } = await rpcClient.rpc("create_customer_with_referral_atomic", {
      p_company_name: parsed.data.companyName,
      p_contact_person: parsed.data.contactPerson,
      p_phone: parsed.data.phone,
      p_email: parsed.data.email || null,
      p_billing_address: parsed.data.billingAddress,
      p_gstin: parsed.data.gstin || null,
      p_business_divisions: parsed.data.businessDivisions,
      p_notes: parsed.data.notes || null,
      p_acquisition_source: parsed.data.acquisitionSource,
      p_referrer_customer_id: parsed.data.referrerCustomerId || null,
      p_existing_partner_id: parsed.data.referralPartnerId || null,
      p_partner_name: parsed.data.referralPartnerName || null,
      p_partner_phone: parsed.data.referralPartnerPhone || null,
      p_partner_email: parsed.data.referralPartnerEmail || null,
      p_commission_type: parsed.data.commissionType || "PERCENTAGE",
      p_commission_value: parsed.data.commissionValue || 0,
      p_policy_type: parsed.data.commissionPolicy || "FIRST_ORDER",
      p_cap_paise: parsed.data.commissionCapPaise || null,
      p_effective_from: parsed.data.referralEffectiveFrom || null,
      p_effective_to: parsed.data.referralEffectiveTo || null,
    });
    if (referralError || !customerId) {
      return { success: false, error: referralError?.message || "Failed to create customer and referral relationship." };
    }
    const created = await getCustomerById(String(customerId));
    if (!created) return { success: false, error: "Customer was created but could not be loaded." };
    await recordAudit({
      action: "CREATE_CUSTOMER",
      entityType: "CUSTOMER",
      entityId: created.id,
      metadata: { code: created.code, companyName: parsed.data.companyName, referral: true },
    });
    return { success: true, customer: created };
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({
      company_name: parsed.data.companyName.trim(),
      contact_person: parsed.data.contactPerson.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email?.trim().toLowerCase() || null,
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
  if (input.email !== undefined) patch.email = input.email.trim().toLowerCase() || null;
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

export async function archiveCustomer(id: string, reason: string): Promise<{ success: boolean; error?: string }> {
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 8) return { success: false, error: "Provide a reason of at least 8 characters." };
  const { supabase } = await requireAdminSession();
  const { data: previous, error: previousError } = await supabase.from("customers").select("code, status").eq("id", id).maybeSingle();
  if (previousError || !previous) return { success: false, error: previousError?.message || "Customer not found." };
  if (previous.status === "ARCHIVED") return { success: true };
  const { error } = await supabase
    .from("customers")
    .update({ status: "ARCHIVED", updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "ARCHIVE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: id,
    metadata: { reason: normalizedReason, customerCode: previous.code, previousState: previous.status, resultingState: "ARCHIVED" },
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
