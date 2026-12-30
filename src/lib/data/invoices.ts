"use server";

import { z } from "zod";
import type { InvoiceEntity, InvoiceItemEntity, SplitPaymentDetail } from "@/types/admin";
import { requireAdminSession, requireAdminRpcSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { addBusinessCalendarDays, getBusinessDateString, toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";
import { getInvoiceRpcUnavailableMessage } from "@/lib/admin-controls/invoice-rpc-errors";
import { formatInvoiceActionError } from "@/lib/admin-controls/invoice-action-errors";
import { createInvoiceShareUrl } from "@/lib/security/invoice-share";
import { calculateInvoiceAmounts } from "@/lib/admin-controls/invoice-calculations";
import { formatCompanyAddress, isValidIndianGstin, resolvePlaceOfSupply } from "@/lib/admin-controls/place-of-supply";

const invoiceItemSchema = z
  .object({
    serviceId: z.string().optional(),
    occurrenceId: z.string().optional(),
    description: z.string().min(1, "Item description is required"),
    ratePaise: z.number().int().nonnegative(),
    quantity: z.number().int().positive(),
    billingTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    discountType: z.enum(["NONE", "FLAT_RUPEE", "PERCENTAGE"]).optional().default("NONE"),
    discountValue: z.number().nonnegative().optional().default(0),
  })
  .refine((it) => it.discountValue === 0, "Discounts are not available for new billing.")
  .refine(
    (it) => !it.startDate || !it.endDate || it.endDate >= it.startDate,
    "Line end date cannot be earlier than line start date"
  );

const splitPaymentSchema = z.object({
  mode: z.enum(["CASH", "BANK_TRANSFER"]),
  amountPaise: z.number().int().positive(),
  paymentDate: z.string().optional(),
  reference: z.string().optional(),
});

const createInvoiceSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  customerId: z.string().min(1, "Customer is required"),
  projectId: z.string().optional(),
  agreementId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  invoiceType: z.enum(["TAX_INVOICE", "ADVANCE_INVOICE", "CREDIT", "EMI"]),
  items: z.array(invoiceItemSchema).min(1, "At least one line item is required"),
  discountType: z.enum(["FLAT_RUPEE", "PERCENTAGE"]).optional(),
  discountValue: z.number().nonnegative().optional(),
  gstEnabled: z.boolean().default(false),
  gstType: z.enum(["INTRA_STATE", "INTER_STATE"]).optional(),
  gstRatePercent: z.number().min(0).max(28).default(18),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  paymentTerms: z.string().optional(),
  termsAndConditions: z.string().optional(),
  placeOfSupply: z.string().max(120).optional(),
  paymentMode: z
    .enum(["CASH", "BANK_TRANSFER", "CREDIT", "SPLIT"])
    .optional(),
  splitDetails: z.array(splitPaymentSchema).optional(),
  confirmSplitPayments: z.boolean().optional().default(false),
  advanceAppliedPaise: z.number().int().nonnegative().optional(),
  advanceId: z.string().uuid().optional(),
  reconcileProjectPayments: z.boolean().optional(),
  paymentSchedule: z.object({
    arrangement: z.enum(["FULL", "PARTIAL", "INSTALMENTS"]),
    advanceAmountPaise: z.number().int().nonnegative().default(0),
    advanceDueDate: z.string().optional(),
    advanceReceived: z.boolean().default(false),
    advancePaymentMode: z.enum(["BANK_TRANSFER", "CASH"]).optional(),
    advancePaymentDate: z.string().optional(),
    advancePaymentReference: z.string().max(200).optional(),
    instalments: z.array(z.object({
      amountPaise: z.number().int().positive(),
      dueDate: z.string().min(1),
    })).max(36).default([]),
  }).optional(),
  isDraft: z.boolean().optional(),
  notes: z.string().optional(),
}).superRefine((input, context) => {
  if ((input.discountValue || 0) > 0) context.addIssue({ code: "custom", path: ["discountValue"], message: "Discounts are not available for new billing." });
});

export type CreateInvoiceInput = z.input<typeof createInvoiceSchema>;

export interface InvoiceFilters {
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: InvoiceEntity["status"] | "ALL" | string;
  invoiceType?: string;
  gstFilter?: string;
  paymentMode?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmountPaise?: number;
  maxAmountPaise?: number;
  customerId?: string;
  projectId?: string;
  search?: string;
}

const invoiceListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  status: z.enum(["ALL", "DRAFT", "PENDING", "PART_PAID", "PAID", "OVERDUE", "CANCELLED", "REFUNDED"]).optional(),
  invoiceType: z.enum(["ALL", "TAX_INVOICE", "ADVANCE_INVOICE", "CREDIT", "EMI"]).optional(),
  gstFilter: z.enum(["ALL", "GST", "NON_GST"]).optional(),
  paymentMode: z.enum(["ALL", "BANK_TRANSFER", "CASH", "CREDIT"]).optional(),
  invoiceId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  minAmountPaise: z.number().int().nonnegative().optional(), maxAmountPaise: z.number().int().nonnegative().optional(),
  search: z.string().max(200).optional(), page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(100).optional(),
});
export type InvoiceListOptions = z.infer<typeof invoiceListSchema>;

export async function getInvoicePage(input: InvoiceListOptions = {}): Promise<{ invoices: InvoiceEntity[]; total: number; totalPages: number }> {
  const filters = invoiceListSchema.parse(input);
  toBusinessTimestampBounds({ from: filters.dateFrom, to: filters.dateTo });
  if (filters.minAmountPaise !== undefined && filters.maxAmountPaise !== undefined && filters.minAmountPaise > filters.maxAmountPaise) throw new Error("Minimum amount cannot exceed maximum amount.");
  const { supabase } = await requireAdminSession();
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const rawSearch = (filters.search || "").trim();
  const search = rawSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (rawSearch && !search) return { invoices: [], total: 0, totalPages: 1 };
  let customerIds: string[] = [];
  let itemInvoiceIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, items] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("invoice_items").select("invoice_id").ilike("description", pattern).limit(201),
    ]);
    if (customers.error || items.error) throw new Error("Unable to search invoice customers or services.");
    if ((customers.data?.length || 0) > 200 || (items.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    customerIds = (customers.data || []).map((row) => String(row.id));
    itemInvoiceIds = [...new Set((items.data || []).map((row) => String(row.invoice_id)))];
  }
  let query = supabase.from("invoices").select("*", { count: "exact" }).order("issue_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (filters.invoiceId) query = query.eq("id", filters.invoiceId);
  if (filters.customerId) query = query.eq("customer_id", filters.customerId);
  if (filters.division && filters.division !== "COMBINED") query = query.eq("business_division", filters.division);
  if (filters.status && filters.status !== "ALL") query = query.eq("status", filters.status);
  if (filters.invoiceType && filters.invoiceType !== "ALL") query = query.eq("invoice_type", filters.invoiceType);
  if (filters.gstFilter && filters.gstFilter !== "ALL") query = query.eq("gst_enabled", filters.gstFilter === "GST");
  if (filters.dateFrom) query = query.gte("issue_date", filters.dateFrom);
  if (filters.dateTo) query = query.lte("issue_date", filters.dateTo);
  if (filters.minAmountPaise !== undefined) query = query.gte("total_paise", filters.minAmountPaise);
  if (filters.maxAmountPaise !== undefined) query = query.lte("total_paise", filters.maxAmountPaise);
  if (search) {
    const clauses = [`invoice_number.ilike.%${search}%`];
    if (customerIds.length) clauses.push(`customer_id.in.(${customerIds.join(",")})`);
    if (itemInvoiceIds.length) clauses.push(`id.in.(${itemInvoiceIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  if (filters.paymentMode && filters.paymentMode !== "ALL") {
    const modes = filters.paymentMode === "BANK_TRANSFER" ? ["BANK_TRANSFER", "UPI", "UPI_QR"] : [filters.paymentMode];
    // Narrow by the other invoice filters first, so a large payment history
    // does not prevent a small filtered invoice set from being inspected.
    const candidates = await query.range(0, 200);
    if (candidates.error) throw new Error("Unable to filter invoice payment methods.");
    if ((candidates.data?.length || 0) > 200) throw new Error("Use a date, status or invoice search to narrow payment-method results.");
    const candidateIds = (candidates.data || []).map((row) => String(row.id));
    if (!candidateIds.length) return { invoices: [], total: 0, totalPages: 1 };
    const paymentInvoiceIds = new Set<string>();
    for (let offset = 0; ; offset += 200) {
      const payments = await supabase.from("payments").select("invoice_id").is("reversed_at", null).in("invoice_id", candidateIds).in("payment_mode", modes).order("id", { ascending: true }).range(offset, offset + 199);
      if (payments.error) throw new Error("Unable to filter invoice payment methods.");
      for (const payment of payments.data || []) if (payment.invoice_id) paymentInvoiceIds.add(String(payment.invoice_id));
      if ((payments.data?.length || 0) < 200) break;
    }
    const splitResults = await Promise.all(modes.map((mode) => supabase.from("invoices").select("id").in("id", candidateIds).contains("split_details", [{ mode }]).limit(201)));
    if (splitResults.some((result) => result.error)) throw new Error("Unable to filter invoice payment methods.");
    for (const result of splitResults) for (const row of result.data || []) paymentInvoiceIds.add(String(row.id));
    const clauses = [`payment_mode.in.(${modes.join(",")})`];
    if (paymentInvoiceIds.size) clauses.push(`id.in.(${[...paymentInvoiceIds].join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch invoices: ${error.message}`);
  const invoiceRows = (data || []) as Record<string, unknown>[];
  const invoiceIds = invoiceRows.map((row) => String(row.id));
  const relatedCustomerIds = [...new Set(invoiceRows.map((row) => String(row.customer_id)))];
  const [customerResult, itemRows] = await Promise.all([
    relatedCustomerIds.length
      ? supabase.from("customers").select("id, company_name, gstin, code").in("id", relatedCustomerIds)
      : Promise.resolve({ data: [], error: null }),
    (async () => {
      const rows: Record<string, unknown>[] = [];
      for (let offset = 0; invoiceIds.length; offset += 200) {
        const items = await supabase.from("invoice_items").select("*").in("invoice_id", invoiceIds).order("id", { ascending: true }).range(offset, offset + 199);
        if (items.error) throw new Error("Unable to load invoice services.");
        rows.push(...((items.data || []) as Record<string, unknown>[]));
        if ((items.data?.length || 0) < 200) break;
      }
      return rows;
    })(),
  ]);
  if (customerResult.error) throw new Error("Unable to load invoice customers.");
  const customerMap = new Map<string, { company_name: string; gstin?: string; code?: string }>();
  for (const customer of customerResult.data || []) customerMap.set(String(customer.id), { company_name: String(customer.company_name), gstin: customer.gstin || undefined, code: customer.code || undefined });
  const itemsMap = new Map<string, InvoiceItemEntity[]>();
  for (const item of itemRows) {
    const invoiceId = String(item.invoice_id);
    const list = itemsMap.get(invoiceId) || [];
    list.push({ id: String(item.id), invoiceId, serviceId: item.service_id ? String(item.service_id) : undefined, description: String(item.description), ratePaise: Number(item.rate_paise || 0), quantity: Number(item.quantity || 1), billingTimeline: String(item.billing_timeline) as InvoiceItemEntity["billingTimeline"], startDate: item.start_date ? String(item.start_date) : undefined, endDate: item.end_date ? String(item.end_date) : undefined, discountType: item.discount_type ? String(item.discount_type) as InvoiceItemEntity["discountType"] : "NONE", discountValue: Number(item.discount_value || 0), discountPaise: Number(item.discount_paise || 0), amountPaise: Number(item.amount_paise || 0) });
    itemsMap.set(invoiceId, list);
  }
  const total = count ?? 0;
  return { invoices: invoiceRows.map((row) => mapInvoiceRow(row, customerMap, itemsMap)), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getInvoicesForExport(input: InvoiceListOptions = {}): Promise<InvoiceEntity[]> {
  const first = await getInvoicePage({ ...input, page: 1, limit: 100 });
  const result = [...first.invoices];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getInvoicePage({ ...input, page, limit: 100 })).invoices);
  return result;
}

function mapInvoiceRow(
  row: Record<string, unknown>,
  customerMap: Map<string, { company_name: string; gstin?: string; code?: string }>,
  itemsMap: Map<string, InvoiceItemEntity[]>
): InvoiceEntity {
  const id = String(row.id);
  const cus = customerMap.get(String(row.customer_id));
  const cusSnap = (row.customer_snapshot as Record<string, unknown> | null) || null;
  const compSnap = (row.company_snapshot as Record<string, unknown> | null) || null;
  return {
    id,
    invoiceNumber: String(row.invoice_number),
    customerId: String(row.customer_id),
    customerName: String(cusSnap?.companyName || cus?.company_name || "Unknown Customer"),
    customerGstin: (cusSnap?.gstin ? String(cusSnap.gstin) : undefined) || cus?.gstin || undefined,
    businessDivision: String(row.business_division) as InvoiceEntity["businessDivision"],
    invoiceType: String(row.invoice_type) as InvoiceEntity["invoiceType"],
    status: String(row.status) as InvoiceEntity["status"],
    subtotalPaise: Number(row.subtotal_paise || 0),
    discountType: row.discount_type ? (String(row.discount_type) as InvoiceEntity["discountType"]) : undefined,
    discountValue: row.discount_value !== null && row.discount_value !== undefined ? Number(row.discount_value) : undefined,
    discountPaise: Number(row.discount_paise || 0),
    gstEnabled: Boolean(row.gst_enabled),
    gstType: row.gst_type ? (String(row.gst_type) as InvoiceEntity["gstType"]) : undefined,
    gstRatePercent: row.gst_rate_percent !== null && row.gst_rate_percent !== undefined ? Number(row.gst_rate_percent) : undefined,
    cgstPaise: Number(row.cgst_paise || 0),
    sgstPaise: Number(row.sgst_paise || 0),
    igstPaise: Number(row.igst_paise || 0),
    totalTaxPaise: Number(row.total_tax_paise || 0),
    totalPaise: Number(row.total_paise || 0),
    paidPaise: Number(row.paid_paise || 0),
    advanceAppliedPaise: Number(row.advance_applied_paise || 0),
    balancePaise: Number(row.balance_paise || 0),
    issueDate: String(row.issue_date),
    dueDate: String(row.due_date),
    paymentTerms: row.payment_terms ? String(row.payment_terms) : undefined,
    termsAndConditions: row.terms_and_conditions ? String(row.terms_and_conditions) : undefined,
    paymentMode: row.payment_mode ? (String(row.payment_mode) as InvoiceEntity["paymentMode"]) : undefined,
    splitDetails: (row.split_details as SplitPaymentDetail[]) || undefined,
    companySnapshot: compSnap || undefined,
    customerSnapshot: cusSnap || undefined,
    projectId: row.project_id ? String(row.project_id) : undefined,
    agreementId: row.agreement_id ? String(row.agreement_id) : undefined,
    items: itemsMap.get(id) || [],
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function getInvoices(filters?: InvoiceFilters): Promise<InvoiceEntity[]> {
  if (filters?.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    throw new Error("From date must be on or before To date.");
  }
  const { supabase } = await requireAdminSession();

  const searchTerm = filters?.search?.trim().toLocaleLowerCase();
  let matchingCustomerIds: string[] = [];
  let matchingItemInvoiceIds: string[] = [];
  if (searchTerm) {
    const safeSearch = searchTerm.replace(/[%,]/g, " ");
    const [{ data: matchingCustomers, error: customerSearchError }, { data: matchingItems, error: itemSearchError }] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.%${safeSearch}%,code.ilike.%${safeSearch}%`).limit(5000),
      supabase.from("invoice_items").select("invoice_id").ilike("description", `%${safeSearch}%`).limit(5000),
    ]);
    if (customerSearchError) throw new Error(`Failed to search invoice customers: ${customerSearchError.message}`);
    if (itemSearchError) throw new Error(`Failed to search invoice items: ${itemSearchError.message}`);
    matchingCustomerIds = ((matchingCustomers || []) as { id: string }[]).map((customer) => customer.id);
    matchingItemInvoiceIds = ((matchingItems || []) as { invoice_id: string }[]).map((item) => item.invoice_id);
  }

  let query = supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters?.division && filters.division !== "COMBINED") {
    query = query.eq("business_division", filters.division);
  }
  if (filters?.status && filters.status !== "ALL") {
    query = query.eq("status", filters.status);
  }
  if (filters?.invoiceType && filters.invoiceType !== "ALL") {
    query = query.eq("invoice_type", filters.invoiceType);
  }
  if (filters?.customerId) {
    query = query.eq("customer_id", filters.customerId);
  }
  if (filters?.projectId) {
    query = query.eq("project_id", filters.projectId);
  }
  if (filters?.gstFilter === "GST") {
    query = query.eq("gst_enabled", true);
  } else if (filters?.gstFilter === "NON_GST") {
    query = query.eq("gst_enabled", false);
  }
  if (filters?.dateFrom) {
    query = query.gte("issue_date", filters.dateFrom);
  }
  if (filters?.dateTo) {
    query = query.lte("issue_date", filters.dateTo);
  }
  if (filters?.minAmountPaise !== undefined && filters.minAmountPaise >= 0) {
    query = query.gte("total_paise", filters.minAmountPaise);
  }
  if (filters?.maxAmountPaise !== undefined && filters.maxAmountPaise >= 0) {
    query = query.lte("total_paise", filters.maxAmountPaise);
  }
  if (searchTerm) {
    const safeSearch = searchTerm.replace(/[%,]/g, " ");
    const searchClauses = [`invoice_number.ilike.%${safeSearch}%`];
    if (matchingCustomerIds.length) searchClauses.push(`customer_id.in.(${matchingCustomerIds.join(",")})`);
    if (matchingItemInvoiceIds.length) searchClauses.push(`id.in.(${matchingItemInvoiceIds.join(",")})`);
    query = query.or(searchClauses.join(","));
  }

  const [{ data: rows, error }, { data: payRows }] = await Promise.all([
    query,
    filters?.paymentMode && filters.paymentMode !== "ALL"
      ? supabase.from("payments").select("invoice_id, payment_mode").eq("payment_mode", filters.paymentMode)
      : Promise.resolve({ data: [] as { invoice_id: string | null; payment_mode: string }[] }),
  ]);

  if (error) {
    throw new Error(`Failed to fetch invoices: ${error.message}`);
  }

  const invoiceRows = (rows || []) as Record<string, unknown>[];
  const invoiceIds = invoiceRows.map((row) => String(row.id));
  const customerIds = [...new Set(invoiceRows.map((row) => String(row.customer_id)))];
  const [{ data: cusRows }, { data: itemRows }] = await Promise.all([
    customerIds.length
      ? supabase.from("customers").select("id, company_name, gstin, code").in("id", customerIds)
      : Promise.resolve({ data: [] as { id: string; company_name: string; gstin?: string; code?: string }[] }),
    invoiceIds.length
      ? supabase.from("invoice_items").select("*").in("invoice_id", invoiceIds)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);

  const cusMap = new Map<string, { company_name: string; gstin?: string; code?: string }>();
  for (const c of (cusRows || []) as { id: string; company_name: string; gstin?: string; code?: string }[]) {
    cusMap.set(c.id, c);
  }

  const itemsMap = new Map<string, InvoiceItemEntity[]>();
  for (const it of (itemRows || []) as Record<string, unknown>[]) {
    const invId = String(it.invoice_id);
    const arr = itemsMap.get(invId) || [];
    arr.push({
      id: String(it.id),
      invoiceId: invId,
      serviceId: it.service_id ? String(it.service_id) : undefined,
      description: String(it.description),
      ratePaise: Number(it.rate_paise || 0),
      quantity: Number(it.quantity || 1),
      billingTimeline: String(it.billing_timeline) as InvoiceItemEntity["billingTimeline"],
      startDate: it.start_date ? String(it.start_date) : undefined,
      endDate: it.end_date ? String(it.end_date) : undefined,
      discountType: it.discount_type ? (String(it.discount_type) as InvoiceItemEntity["discountType"]) : "NONE",
      discountValue: it.discount_value !== null && it.discount_value !== undefined ? Number(it.discount_value) : 0,
      discountPaise: Number(it.discount_paise || 0),
      amountPaise: Number(it.amount_paise || 0),
    });
    itemsMap.set(invId, arr);
  }

  let list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapInvoiceRow(r, cusMap, itemsMap)
  );

  if (filters?.paymentMode && filters.paymentMode !== "ALL") {
    const paidInvIds = new Set(
      ((payRows || []) as { invoice_id: string | null }[])
        .map((p) => p.invoice_id)
        .filter((x): x is string => Boolean(x))
    );
    list = list.filter(
      (i) =>
        i.paymentMode === filters.paymentMode ||
        paidInvIds.has(i.id) ||
        (i.splitDetails || []).some((s) => s.mode === filters.paymentMode)
    );
  }

  if (searchTerm) {
    const q = searchTerm;
    list = list.filter(
      (i) =>
        i.invoiceNumber.toLocaleLowerCase().includes(q) ||
        (i.customerName && i.customerName.toLocaleLowerCase().includes(q)) ||
        (cusMap.get(i.customerId)?.code || "").toLocaleLowerCase().includes(q) ||
        i.items.some((item) => item.description.toLocaleLowerCase().includes(q))
    );
  }

  return list;
}

export async function getInvoiceById(id: string): Promise<InvoiceEntity | null> {
  const { supabase } = await requireAdminSession();
  const { data: row, error } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to fetch invoice: ${error.message}`);
  if (!row) return null;
  const invoice = row as Record<string, unknown>;
  const [{ data: customer }, { data: items }] = await Promise.all([
    supabase.from("customers").select("id, company_name, gstin").eq("id", String(invoice.customer_id)).maybeSingle(),
    supabase.from("invoice_items").select("*").eq("invoice_id", id),
  ]);
  const customerMap = new Map<string, { company_name: string; gstin?: string }>();
  if (customer) customerMap.set(String(customer.id), customer as { company_name: string; gstin?: string });
  const itemsMap = new Map<string, InvoiceItemEntity[]>();
  itemsMap.set(id, ((items || []) as Record<string, unknown>[]).map((it) => ({
    id: String(it.id), invoiceId: id, serviceId: it.service_id ? String(it.service_id) : undefined,
    description: String(it.description), ratePaise: Number(it.rate_paise || 0), quantity: Number(it.quantity || 1),
    billingTimeline: String(it.billing_timeline) as InvoiceItemEntity["billingTimeline"],
    startDate: it.start_date ? String(it.start_date) : undefined, endDate: it.end_date ? String(it.end_date) : undefined,
    discountType: it.discount_type ? String(it.discount_type) as InvoiceItemEntity["discountType"] : "NONE",
    discountValue: it.discount_value !== null && it.discount_value !== undefined ? Number(it.discount_value) : 0,
    discountPaise: Number(it.discount_paise || 0), amountPaise: Number(it.amount_paise || 0),
  })));
  return mapInvoiceRow(invoice, customerMap, itemsMap);
}

export async function getInvoiceShareUrl(invoiceId: string): Promise<string> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("invoices")
    .select("invoice_number, status")
    .eq("id", invoiceId)
    .maybeSingle();
  if (error || !data) throw new Error("Invoice could not be found. Refresh the invoice list and try again.");
  if (["DRAFT", "CANCELLED"].includes(String(data.status))) {
    throw new Error("Only issued invoices can be shared with a customer.");
  }
  return createInvoiceShareUrl(String(data.invoice_number));
}

export async function createInvoice(input: CreateInvoiceInput): Promise<InvoiceEntity> {
  const parsed = createInvoiceSchema.parse(input);
  if (parsed.invoiceType === "EMI") throw new Error("Creating new EMI invoices has been retired.");
  if (parsed.paymentSchedule?.arrangement === "INSTALMENTS" || (parsed.paymentSchedule?.instalments.length || 0) > 0) {
    throw new Error("New EMI instalment schedules have been retired. Use the invoice due date and record actual payments normally.");
  }
  const { supabase, rpcSupabase, session } = await requireAdminRpcSession();

  const [{ data: customer }, { data: agency }] = await Promise.all([
    supabase
      .from("customers")
      .select("id, code, company_name, contact_person, phone, email, billing_address, state_region, country, gstin")
      .eq("id", parsed.customerId)
      .maybeSingle(),
    supabase.from("agency_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (!customer) {
    throw new Error("Customer not found. Cannot issue invoice for nonexistent customer.");
  }

  const cusRow = customer as Record<string, unknown>;
  const customerGstinRaw = cusRow.gstin ? String(cusRow.gstin).trim().toUpperCase() : "";
  if (customerGstinRaw && !isValidIndianGstin(customerGstinRaw) && parsed.gstEnabled) {
    throw new Error("Customer GSTIN is invalid. Update the customer's 15-character GSTIN or issue without GST.");
  }

  const confirmedPlaceOfSupply = resolvePlaceOfSupply({
    explicitPlaceOfSupply: parsed.placeOfSupply,
    customerGstin: customerGstinRaw,
    stateRegion: cusRow.state_region ? String(cusRow.state_region) : "",
    country: cusRow.country ? String(cusRow.country) : "",
    billingAddress: cusRow.billing_address ? String(cusRow.billing_address) : "",
  });
  if (!parsed.isDraft && !confirmedPlaceOfSupply) {
    throw new Error("Place of Supply could not be determined from the customer's GSTIN, state, or address. Please confirm the Place of Supply before issuing.");
  }

  const agRow = (agency || {}) as Record<string, unknown>;
  const companySnapshot = {
    // Versioned in the immutable issue snapshot so later PDF redesigns never alter old invoices.
    documentFormatVersion: "CENEXA_A4_RECTANGULAR_V1",
    companyName: String(agRow.company_name || agRow.agency_name || "Cenexa Systems"),
    legalName: String(agRow.legal_name || agRow.company_name || "Cenexa Systems"),
    address: formatCompanyAddress(agRow),
    email: String(agRow.email || agRow.billing_email || agRow.support_email || ""),
    phone: String(agRow.phone || ""),
    gstin: String(agRow.gstin || ""),
    bankAccountHolder: String(agRow.bank_account_holder || ""),
    bankName: String(agRow.bank_name || ""),
    accountNumber: String(agRow.account_number || ""),
    ifscCode: String(agRow.ifsc_code || ""),
    bankBranch: String(agRow.bank_branch || ""),
    gpayNumber: String(agRow.gpay_number || ""),
    upiId: String(agRow.upi_id || ""),
    logoPath: agRow.logo_path ? String(agRow.logo_path) : "",
  };
  const customerSnapshot = {
    code: String(cusRow.code || ""),
    companyName: String(cusRow.company_name || ""),
    contactPerson: String(cusRow.contact_person || ""),
    phone: String(cusRow.phone || ""),
    email: String(cusRow.email || ""),
    billingAddress: String(cusRow.billing_address || ""),
    stateRegion: cusRow.state_region ? String(cusRow.state_region) : "",
    country: cusRow.country ? String(cusRow.country) : "",
    placeOfSupply: confirmedPlaceOfSupply,
    gstin: customerGstinRaw,
  };

  const { computedItems, subtotalPaise, discountPaise, cgstPaise, sgstPaise, igstPaise, totalTaxPaise, totalPaise } = calculateInvoiceAmounts(
    parsed.items,
    parsed.discountType || "NONE",
    parsed.discountValue ?? 0,
    parsed.gstEnabled,
    parsed.gstType || "INTRA_STATE",
    parsed.gstRatePercent ?? 18,
  );
  const paymentSchedule = parsed.paymentSchedule;
  if (paymentSchedule) {
    if (parsed.isDraft) throw new Error("Payment schedules are created only when the invoice is issued.");
    const expectedAdvance = paymentSchedule.advanceAmountPaise;
    if (paymentSchedule.arrangement === "PARTIAL" && (expectedAdvance <= 0 || expectedAdvance >= totalPaise)) {
      throw new Error("Partial payment requires an expected advance below the invoice total.");
    }
    if (paymentSchedule.arrangement === "FULL" && (expectedAdvance !== 0 || paymentSchedule.instalments.length > 0)) {
      throw new Error("Full payment does not accept an advance or instalment schedule.");
    }
    if (paymentSchedule.arrangement === "PARTIAL" && paymentSchedule.instalments.length > 0) {
      throw new Error("Partial payment does not accept an EMI schedule.");
    }
    if (paymentSchedule.arrangement === "INSTALMENTS") {
      if (expectedAdvance < 0 || expectedAdvance >= totalPaise) throw new Error("Expected advance must be less than the invoice total.");
      if (paymentSchedule.instalments.length < 2) throw new Error("Choose at least two remaining instalments.");
      if (paymentSchedule.instalments.reduce((sum, row) => sum + row.amountPaise, 0) !== totalPaise - expectedAdvance) {
        throw new Error("Instalment amounts must add up exactly to the remaining invoice balance.");
      }
    }
    if (paymentSchedule.advanceReceived && (!expectedAdvance || !paymentSchedule.advancePaymentMode || !paymentSchedule.advancePaymentDate)) {
      throw new Error("Choose the payment method and date for the advance received.");
    }
  }

  // R7 Financial Integrity:
  // Selecting a payment mode or applying an advance NEVER creates a fake cash payment row.
  // Cash collections are recorded strictly via recordPayment().
  const advanceApplied = parsed.advanceAppliedPaise || 0;
  if (advanceApplied > totalPaise) throw new Error("Advance allocation cannot exceed the invoice total.");
  if (advanceApplied > 0 && !parsed.advanceId) throw new Error("Select the actual advance order used for this invoice allocation.");
  if (parsed.reconcileProjectPayments && (!parsed.projectId || parsed.isDraft || parsed.invoiceType !== "TAX_INVOICE" || advanceApplied > 0 || parsed.advanceId || paymentSchedule || parsed.splitDetails?.length)) {
    throw new Error("A final project invoice needs an issued standard invoice with a project and no new cash or duplicate advance allocation.");
  }
  if (parsed.reconcileProjectPayments && parsed.gstEnabled) throw new Error("The final project invoice must be issued without GST.");

  const idempotencyKey = parsed.idempotencyKey || crypto.randomUUID();
  const invoicePayload = {
      invoice_number: "assigned atomically by the database",
      customer_id: parsed.customerId,
      project_id: parsed.projectId || null,
      agreement_id: parsed.agreementId || null,
      business_division: parsed.businessDivision,
      invoice_type: parsed.invoiceType,
      subtotal_paise: subtotalPaise,
      discount_type: parsed.discountType || null,
      discount_value: parsed.discountValue ?? null,
      discount_paise: discountPaise,
      gst_enabled: parsed.gstEnabled,
      gst_type: parsed.gstType || null,
      gst_rate_percent: parsed.gstRatePercent ?? 18,
      cgst_paise: cgstPaise,
      sgst_paise: sgstPaise,
      igst_paise: igstPaise,
      total_tax_paise: totalTaxPaise,
      total_paise: totalPaise,
      issue_date: parsed.issueDate,
      due_date: parsed.dueDate,
      payment_terms: parsed.paymentTerms || null,
      terms_and_conditions: parsed.termsAndConditions || null,
      payment_mode: parsed.paymentMode || null,
      split_details: parsed.splitDetails || null,
      company_snapshot: companySnapshot,
      customer_snapshot: customerSnapshot,
      notes: parsed.notes || null,
      advance_applied_paise: advanceApplied,
      is_draft: Boolean(parsed.isDraft),
      confirm_split_payments: Boolean(parsed.confirmSplitPayments),
  };
  const invoiceItems = computedItems.map((i) => ({
      service_id: i.serviceId || null,
      occurrence_id: i.occurrenceId || null,
      description: i.description,
      rate_paise: i.ratePaise,
      quantity: i.quantity,
      billing_timeline: i.billingTimeline,
      start_date: i.startDate || null,
      end_date: i.endDate || null,
      discount_type: i.discountType || "NONE",
      discount_value: i.discountValue ?? 0,
      discount_paise: i.discountPaise || 0,
      amount_paise: i.amountPaise,
  }));
  const paymentSplits = parsed.splitDetails?.map((split) => ({
      amount_paise: split.amountPaise,
      mode: split.mode,
      payment_date: split.paymentDate || parsed.issueDate,
      reference: split.reference || null,
  })) || [];

  const { data: resultData, error } = paymentSchedule && !parsed.isDraft
    ? await rpcSupabase.rpc("create_invoice_with_payment_schedule_atomic", {
      p_invoice: invoicePayload,
      p_items: invoiceItems,
      p_schedule: {
        arrangement: paymentSchedule.arrangement,
        advance_amount_paise: paymentSchedule.advanceAmountPaise,
        advance_due_date: paymentSchedule.advanceDueDate || parsed.issueDate,
        advance_received: paymentSchedule.advanceReceived,
        advance_payment_mode: paymentSchedule.advancePaymentMode || null,
        advance_payment_date: paymentSchedule.advancePaymentDate || null,
        advance_payment_reference: paymentSchedule.advancePaymentReference || null,
        instalments: paymentSchedule.instalments.map((row) => ({ amount_paise: row.amountPaise, due_date: row.dueDate })),
      },
      p_actor_id: session.profile.id,
      p_idempotency_key: idempotencyKey,
    } as never)
    : parsed.reconcileProjectPayments
      ? await rpcSupabase.rpc("create_project_reconciled_invoice_atomic", {
    p_invoice: invoicePayload,
    p_items: invoiceItems,
    p_splits: paymentSplits,
    p_advance_id: parsed.advanceId || null,
    p_actor_id: session.profile.id,
    p_idempotency_key: idempotencyKey,
  } as never)
      : await rpcSupabase.rpc("create_invoice_with_issued_number_atomic", {
    p_invoice: invoicePayload,
    p_items: invoiceItems,
    p_splits: paymentSplits,
    p_advance_id: parsed.advanceId || null,
    p_actor_id: session.profile.id,
    p_idempotency_key: idempotencyKey,
  } as never);
  const unavailableMessage = getInvoiceRpcUnavailableMessage(
    error?.code,
    error?.message,
    Boolean(paymentSchedule && !parsed.isDraft),
  );
  if (unavailableMessage) throw new Error(unavailableMessage);
  if (error || !resultData) throw new Error(`Failed to create invoice atomically: ${error?.message || "Unknown error"}`);
  const result = resultData as { invoice_id?: string; replayed?: boolean };
  const invoiceId = result.invoice_id;
  if (!invoiceId) throw new Error("Invoice was saved but could not be confirmed. Retry the same request safely.");

  const created = await getInvoiceById(invoiceId);
  if (!created) throw new Error("Created invoice could not be retrieved.");
  return created;
}

export async function issueDraftInvoice(id: string): Promise<InvoiceEntity> {
  const { rpcSupabase, session } = await requireAdminRpcSession();
  const inv = await getInvoiceById(id);
  if (!inv) throw new Error("Invoice not found.");
  const { error } = await rpcSupabase.rpc("issue_draft_invoice_atomic", {
    p_invoice_id: id,
    p_actor_id: session.profile.id,
  } as never);
  if (error) throw new Error(error.message);

  return (await getInvoiceById(id))!;
}

export async function deleteDraftInvoice(id: string): Promise<void> {
  const { rpcSupabase, session } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("delete_draft_invoice_atomic", {
    p_invoice_id: id,
    p_actor_id: session.profile.id,
  } as never);
  if (error) throw new Error(error.message);
}

export async function deleteDraftInvoiceAction(
  id: string
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    await deleteDraftInvoice(id);
    return { ok: true, message: "Draft invoice deleted successfully." };
  } catch (error) {
    console.error("Draft invoice deletion failed", error instanceof Error ? error.message : error);
    return { ok: false, error: formatInvoiceActionError(error) };
  }
}

export async function issueDraftInvoiceAction(
  id: string
): Promise<{ ok: true; invoice: InvoiceEntity; message: string } | { ok: false; error: string }> {
  try {
    const invoice = await issueDraftInvoice(id);
    return { ok: true, invoice, message: "Draft invoice issued successfully." };
  } catch (error) {
    console.error("Draft invoice issuance failed", error instanceof Error ? error.message : error);
    return { ok: false, error: formatInvoiceActionError(error) };
  }
}

export async function updateDraftInvoice(
  id: string,
  input: CreateInvoiceInput
): Promise<InvoiceEntity> {
  const parsed = createInvoiceSchema.parse({ ...input, isDraft: true });
  const { supabase } = await requireAdminSession();

  const existing = await getInvoiceById(id);
  if (!existing) throw new Error("Draft invoice not found.");
  if (existing.status !== "DRAFT") {
    throw new Error("Issued invoices cannot be edited directly; cancel and reissue instead.");
  }

  const { computedItems, subtotalPaise, discountPaise, cgstPaise, sgstPaise, igstPaise, totalTaxPaise, totalPaise } = calculateInvoiceAmounts(
    parsed.items,
    parsed.discountType || "NONE",
    parsed.discountValue ?? 0,
    parsed.gstEnabled,
    parsed.gstType || "INTRA_STATE",
    parsed.gstRatePercent ?? 18,
  );
  const { error: updErr } = await supabase
    .from("invoices")
    .update({
      customer_id: parsed.customerId,
      project_id: parsed.projectId || null,
      agreement_id: parsed.agreementId || null,
      business_division: parsed.businessDivision,
      invoice_type: parsed.invoiceType,
      subtotal_paise: subtotalPaise,
      discount_type: parsed.discountType || null,
      discount_value: parsed.discountValue ?? null,
      discount_paise: discountPaise,
      gst_enabled: parsed.gstEnabled,
      gst_type: parsed.gstType || null,
      gst_rate_percent: parsed.gstRatePercent ?? 18,
      cgst_paise: cgstPaise,
      sgst_paise: sgstPaise,
      igst_paise: igstPaise,
      total_tax_paise: totalTaxPaise,
      total_paise: totalPaise,
      balance_paise: totalPaise,
      issue_date: parsed.issueDate,
      due_date: parsed.dueDate,
      payment_terms: parsed.paymentTerms || null,
      terms_and_conditions: parsed.termsAndConditions || null,
      payment_mode: parsed.paymentMode || null,
      split_details: parsed.splitDetails || null,
      notes: parsed.notes || null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id)
    .eq("status", "DRAFT");

  if (updErr) throw new Error(updErr.message);

  await supabase.from("invoice_items").delete().eq("invoice_id", id);
  await supabase.from("invoice_items").insert(
    computedItems.map((i) => ({
      invoice_id: id,
      service_id: i.serviceId || null,
      occurrence_id: i.occurrenceId || null,
      description: i.description,
      rate_paise: i.ratePaise,
      quantity: i.quantity,
      billing_timeline: i.billingTimeline,
      start_date: i.startDate || null,
      end_date: i.endDate || null,
      discount_type: i.discountType || "NONE",
      discount_value: i.discountValue ?? 0,
      discount_paise: i.discountPaise || 0,
      amount_paise: i.amountPaise,
    })) as never
  );

  await recordAudit({
    action: "UPDATE_INVOICE_DRAFT",
    entityType: "INVOICE",
    entityId: id,
    metadata: { invoiceNumber: existing.invoiceNumber, oldTotalPaise: existing.totalPaise, newTotalPaise: totalPaise },
  });

  return (await getInvoiceById(id))!;
}

export async function recordInvoicePartPayment(
  invoiceId: string,
  amountPaise: number,
  _paymentMode?: string,
  _referenceNote?: string,
  options?: { paymentDate?: string; idempotencyKey?: string }
): Promise<InvoiceEntity> {
  const { rpcSupabase } = await requireAdminRpcSession();
  const inv = await getInvoiceById(invoiceId);
  if (!inv) throw new Error("Invoice not found.");
  if (inv.status === "DRAFT" || inv.status === "CANCELLED" || inv.status === "PAID") {
    throw new Error(`Cannot record payment against a ${inv.status} invoice.`);
  }
  if (!Number.isInteger(amountPaise) || amountPaise <= 0 || amountPaise > inv.balancePaise) {
    throw new Error("Invalid payment amount: must be positive and not exceed invoice balance.");
  }

  const paymentDate = options?.paymentDate || getBusinessDateString();
  const { data: paymentId, error } = await rpcSupabase.rpc("record_payment_atomic", {
    p_invoice_id: invoiceId,
    p_customer_id: inv.customerId,
    p_business_division: inv.businessDivision,
    p_amount_paise: amountPaise,
    p_payment_mode: _paymentMode || "BANK_TRANSFER",
    p_payment_date: paymentDate,
    p_reference_note: _referenceNote || "Invoice part payment",
    p_allocation_type: "DIRECT_INVOICE",
    p_idempotency_key: options?.idempotencyKey || null,
  } as never);
  if (error || !paymentId) throw new Error(error?.message || "Could not record payment.");

  await recordAudit({
    action: "RECORD_INVOICE_PART_PAYMENT",
    entityType: "INVOICE",
    entityId: invoiceId,
    metadata: { amountPaise, paymentId, paymentDate, idempotencyKey: options?.idempotencyKey || null },
  });

  return (await getInvoiceById(invoiceId))!;
}

export async function updateInvoiceDueDate(input: {
  invoiceId: string;
  newDueDate: string;
  reason: string;
}): Promise<InvoiceEntity> {
  const { session, supabase } = await requireAdminSession();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.newDueDate)) {
    throw new Error("Invalid due date format (expected YYYY-MM-DD).");
  }
  const reason = input.reason.trim();
  if (!reason) {
    throw new Error("Audit reason is required to change an invoice due date.");
  }

  const inv = await getInvoiceById(input.invoiceId);
  if (!inv) throw new Error("Invoice not found.");
  if (inv.status === "PAID" || inv.status === "CANCELLED") {
    throw new Error(`Cannot edit due date for a ${inv.status} invoice.`);
  }

  const todayStr = getBusinessDateString();
  let nextStatus = inv.status;
  if (inv.status !== "DRAFT") {
    if (input.newDueDate < todayStr && inv.balancePaise > 0) {
      nextStatus = "OVERDUE";
    } else if (inv.status === "OVERDUE" && input.newDueDate >= todayStr) {
      nextStatus = inv.paidPaise > 0 ? "PART_PAID" : "PENDING";
    }
  }

  const { error } = await supabase
    .from("invoices")
    .update({
      due_date: input.newDueDate,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", input.invoiceId);

  if (error) throw new Error(`Failed to update due date: ${error.message}`);

  await recordAudit({
    action: "UPDATE_INVOICE_DUE_DATE",
    entityType: "INVOICE",
    entityId: input.invoiceId,
    metadata: {
      actor: session.profile.email,
      invoiceNumber: inv.invoiceNumber,
      oldDueDate: inv.dueDate,
      newDueDate: input.newDueDate,
      oldStatus: inv.status,
      newStatus: nextStatus,
      reason,
    },
  });

  return (await getInvoiceById(input.invoiceId))!;
}

export async function cancelInvoice(id: string, reason: string): Promise<InvoiceEntity> {
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 8) throw new Error("A cancellation reason of at least 8 characters is required.");
  const { rpcSupabase } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("cancel_invoice_atomic", {
    p_invoice_id: id,
    p_reason: normalizedReason,
  } as never);
  if (error) {
    throw new Error(error.message);
  }
  return (await getInvoiceById(id))!;
}

export async function cancelInvoiceAction(
  id: string,
  reason: string
): Promise<{ ok: true; invoice: InvoiceEntity; message: string } | { ok: false; error: string }> {
  try {
    const invoice = await cancelInvoice(id, reason);
    return { ok: true, invoice, message: "Invoice cancelled successfully." };
  } catch (error) {
    console.error("Invoice cancellation failed", error instanceof Error ? error.message : error);
    return { ok: false, error: formatInvoiceActionError(error) };
  }
}

export async function duplicateInvoiceToDraft(id: string): Promise<InvoiceEntity> {
  const inv = await getInvoiceById(id);
  if (!inv) throw new Error("Source invoice not found.");
  return createInvoice({
    customerId: inv.customerId,
    businessDivision: inv.businessDivision,
    invoiceType: inv.invoiceType,
    items: inv.items.map((i) => ({
      serviceId: i.serviceId,
      description: i.description,
      ratePaise: i.ratePaise,
      quantity: i.quantity,
      billingTimeline: i.billingTimeline,
      startDate: i.startDate,
      endDate: i.endDate,
    })),
    discountType: inv.discountType,
    discountValue: inv.discountValue,
    gstEnabled: inv.gstEnabled,
    gstType: inv.gstType,
    gstRatePercent: inv.gstRatePercent ?? 18,
    issueDate: getBusinessDateString(),
    dueDate: addBusinessCalendarDays(getBusinessDateString(), 15),
    isDraft: true,
    notes: inv.notes,
  });
}
