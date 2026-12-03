"use server";

import { z } from "zod";
import type { InvoiceEntity, InvoiceItemEntity, SplitPaymentDetail } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

const invoiceItemSchema = z.object({
  serviceId: z.string().optional(),
  description: z.string().min(1, "Item description is required"),
  ratePaise: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  billingTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

const splitPaymentSchema = z.object({
  mode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  amountPaise: z.number().int().positive(),
  reference: z.string().optional(),
});

const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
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
  paymentMode: z
    .enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE", "CREDIT", "SPLIT"])
    .optional(),
  splitDetails: z.array(splitPaymentSchema).optional(),
  advanceAppliedPaise: z.number().int().nonnegative().optional(),
  isDraft: z.boolean().optional(),
  notes: z.string().optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export interface InvoiceFilters {
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: InvoiceEntity["status"] | "ALL" | string;
  invoiceType?: string;
  gstFilter?: string;
  customerId?: string;
  search?: string;
}

function mapInvoiceRow(
  row: Record<string, unknown>,
  customerMap: Map<string, { company_name: string; gstin?: string }>,
  itemsMap: Map<string, InvoiceItemEntity[]>
): InvoiceEntity {
  const id = String(row.id);
  const cus = customerMap.get(String(row.customer_id));
  return {
    id,
    invoiceNumber: String(row.invoice_number),
    customerId: String(row.customer_id),
    customerName: cus?.company_name || "Unknown Customer",
    customerGstin: cus?.gstin || undefined,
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
    balancePaise: Number(row.balance_paise || 0),
    issueDate: String(row.issue_date),
    dueDate: String(row.due_date),
    paymentMode: row.payment_mode ? (String(row.payment_mode) as InvoiceEntity["paymentMode"]) : undefined,
    splitDetails: (row.split_details as SplitPaymentDetail[]) || undefined,
    items: itemsMap.get(id) || [],
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function getInvoices(filters?: InvoiceFilters): Promise<InvoiceEntity[]> {
  const { supabase } = await requireAdminSession();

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

  const [{ data: rows, error }, { data: cusRows }, { data: itemRows }] = await Promise.all([
    query,
    supabase.from("customers").select("id, company_name, gstin"),
    supabase.from("invoice_items").select("*"),
  ]);

  if (error) {
    throw new Error(`Failed to fetch invoices: ${error.message}`);
  }

  const cusMap = new Map<string, { company_name: string; gstin?: string }>();
  for (const c of (cusRows || []) as { id: string; company_name: string; gstin?: string }[]) {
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
      amountPaise: Number(it.amount_paise || 0),
    });
    itemsMap.set(invId, arr);
  }

  let list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapInvoiceRow(r, cusMap, itemsMap)
  );

  if (filters?.search && filters.search.trim() !== "") {
    const q = filters.search.toLowerCase().trim();
    list = list.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.customerName && i.customerName.toLowerCase().includes(q))
    );
  }

  return list;
}

export async function getInvoiceById(id: string): Promise<InvoiceEntity | null> {
  const list = await getInvoices();
  return list.find((i) => i.id === id) || null;
}

export async function createInvoice(input: CreateInvoiceInput): Promise<InvoiceEntity> {
  const parsed = createInvoiceSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", parsed.customerId)
    .maybeSingle();

  if (!customer) {
    throw new Error("Customer not found. Cannot issue invoice for nonexistent customer.");
  }

  const computedItems = parsed.items.map((item) => ({
    ...item,
    amountPaise: Math.round(item.ratePaise * item.quantity),
  }));
  const subtotalPaise = computedItems.reduce((sum, i) => sum + i.amountPaise, 0);

  let discountPaise = 0;
  if (parsed.discountType === "FLAT_RUPEE" && parsed.discountValue) {
    discountPaise = Math.round(parsed.discountValue * 100);
  } else if (parsed.discountType === "PERCENTAGE" && parsed.discountValue) {
    discountPaise = Math.round((subtotalPaise * parsed.discountValue) / 100);
  }
  discountPaise = Math.min(discountPaise, subtotalPaise);

  const taxablePaise = subtotalPaise - discountPaise;

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalTaxPaise = 0;

  if (parsed.gstEnabled) {
    const rate = parsed.gstRatePercent ?? 18;
    totalTaxPaise = Math.round((taxablePaise * rate) / 100);
    if (parsed.gstType === "INTER_STATE") {
      igstPaise = totalTaxPaise;
    } else {
      cgstPaise = Math.floor(totalTaxPaise / 2);
      sgstPaise = totalTaxPaise - cgstPaise;
    }
  }

  const totalPaise = taxablePaise + totalTaxPaise;

  // R7 Financial Integrity:
  // Selecting a payment mode on invoice creation NEVER automatically marks an invoice PAID.
  // Payment collection is a separate, explicit transaction in recordPayment().
  const advanceApplied = Math.min(parsed.advanceAppliedPaise || 0, totalPaise);
  const paidPaise = advanceApplied;
  const balancePaise = totalPaise - paidPaise;
  const status: InvoiceEntity["status"] = parsed.isDraft
    ? "DRAFT"
    : paidPaise > 0 && balancePaise > 0
    ? "PART_PAID"
    : "PENDING";

  const year = new Date().getFullYear();
  const invoiceNumber = await generateNextCode(supabase, "invoices", "invoice_number", `INV-${year}-`);

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      invoice_number: invoiceNumber,
      customer_id: parsed.customerId,
      business_division: parsed.businessDivision,
      invoice_type: parsed.invoiceType,
      status,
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
      paid_paise: paidPaise,
      balance_paise: balancePaise,
      issue_date: parsed.issueDate,
      due_date: parsed.dueDate,
      payment_mode: parsed.paymentMode || null,
      split_details: parsed.splitDetails || null,
      notes: parsed.notes || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create invoice: ${error?.message || "Unknown error"}`);
  }

  const invoiceId = String((data as { id: string }).id);
  await supabase.from("invoice_items").insert(
    computedItems.map((i) => ({
      invoice_id: invoiceId,
      service_id: i.serviceId || null,
      description: i.description,
      rate_paise: i.ratePaise,
      quantity: i.quantity,
      billing_timeline: i.billingTimeline,
      start_date: i.startDate || null,
      end_date: i.endDate || null,
      amount_paise: i.amountPaise,
    })) as never
  );

  await recordAudit({
    action: parsed.isDraft ? "CREATE_INVOICE_DRAFT" : "ISSUE_INVOICE",
    entityType: "INVOICE",
    entityId: invoiceId,
    metadata: { invoiceNumber, totalPaise, status },
  });

  const created = await getInvoiceById(invoiceId);
  if (!created) throw new Error("Created invoice could not be retrieved.");
  return created;
}

export async function issueDraftInvoice(id: string): Promise<InvoiceEntity> {
  const { supabase } = await requireAdminSession();
  const inv = await getInvoiceById(id);
  if (!inv) throw new Error("Invoice not found.");
  if (inv.status !== "DRAFT") throw new Error("Only DRAFT invoices can be issued.");

  const nextStatus = inv.paidPaise > 0 && inv.balancePaise > 0 ? "PART_PAID" : "PENDING";
  const { error } = await supabase
    .from("invoices")
    .update({ status: nextStatus, updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) throw new Error(error.message);

  await recordAudit({
    action: "ISSUE_INVOICE",
    entityType: "INVOICE",
    entityId: id,
    metadata: { invoiceNumber: inv.invoiceNumber },
  });

  return (await getInvoiceById(id))!;
}

export async function recordInvoicePartPayment(
  invoiceId: string,
  amountPaise: number,
  _paymentMode?: string,
  _referenceNote?: string
): Promise<InvoiceEntity> {
  const { supabase } = await requireAdminSession();
  const inv = await getInvoiceById(invoiceId);
  if (!inv) throw new Error("Invoice not found.");
  if (amountPaise <= 0 || amountPaise > inv.balancePaise) {
    throw new Error("Invalid payment amount: exceeds invoice balance.");
  }

  const newPaid = inv.paidPaise + amountPaise;
  const newBalance = Math.max(0, inv.totalPaise - newPaid);
  const nextStatus: InvoiceEntity["status"] = newBalance === 0 ? "PAID" : "PART_PAID";

  const { error } = await supabase
    .from("invoices")
    .update({
      paid_paise: newPaid,
      balance_paise: newBalance,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", invoiceId);

  if (error) throw new Error(error.message);

  await recordAudit({
    action: "RECORD_INVOICE_PART_PAYMENT",
    entityType: "INVOICE",
    entityId: invoiceId,
    metadata: { amountPaise, nextStatus },
  });

  return (await getInvoiceById(invoiceId))!;
}
