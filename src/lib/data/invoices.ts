import { z } from "zod";
import { InvoiceEntity, InvoiceItemEntity, SplitPaymentDetail, rupeesToPaise } from "@/types/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseClient } from "@/lib/supabase/client";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

export const invoiceItemSchema = z.object({
  serviceId: z.string().optional(),
  description: z.string().min(2, "Description is required"),
  ratePaise: z.number().int().min(0, "Rate must be non-negative"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  billingTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const splitPaymentSchema = z.object({
  mode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  amountPaise: z.number().int().min(1, "Amount must be greater than zero"),
  reference: z.string().optional(),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]).default("WEB_DEV"),
  invoiceType: z.enum(["TAX_INVOICE", "ADVANCE_INVOICE", "CREDIT", "EMI"]).default("TAX_INVOICE"),
  items: z.array(invoiceItemSchema).min(1, "At least one item is required"),
  discountType: z.enum(["FLAT_RUPEE", "PERCENTAGE"]).optional(),
  discountValue: z.number().min(0).optional(),
  gstEnabled: z.boolean().optional(),
  gstType: z.enum(["INTRA_STATE", "INTER_STATE"]).optional(),
  gstRatePercent: z.number().min(0).max(100).optional(),
  issueDate: z.string().min(1, "Issue date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE", "CREDIT", "SPLIT"]).optional(),
  splitDetails: z.array(splitPaymentSchema).optional(),
  advanceAppliedPaise: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  isDraft: z.boolean().optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export interface InvoiceFilters {
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: string;
  invoiceType?: string;
  gstFilter?: "ALL" | "GST" | "NON_GST";
  paymentMode?: string;
  customerId?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export async function getInvoices(filters?: InvoiceFilters): Promise<InvoiceEntity[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        let query = supabase.from("invoices").select(`
          *,
          items:invoice_items(*),
          customer:customers(company_name, gstin)
        `);

        if (filters?.division && filters.division !== "COMBINED") {
          query = query.eq("business_division", filters.division);
        }
        if (filters?.status && filters.status !== "ALL") {
          query = query.eq("status", filters.status);
        }
        if (filters?.invoiceType && filters.invoiceType !== "ALL") {
          query = query.eq("invoice_type", filters.invoiceType);
        }
        if (filters?.gstFilter === "GST") {
          query = query.eq("gst_enabled", true);
        } else if (filters?.gstFilter === "NON_GST") {
          query = query.eq("gst_enabled", false);
        }
        if (filters?.customerId) {
          query = query.eq("customer_id", filters.customerId);
        }

        const { data, error } = await query.order("created_at", { ascending: false });
        if (!error && data) {
          return (data as Array<Record<string, unknown>>).map((d) => ({
            id: String(d.id),
            invoiceNumber: String(d.invoice_number),
            customerId: String(d.customer_id),
            customerName: ((d.customer as Record<string, string>)?.company_name) || "Unknown Customer",
            customerGstin: (d.customer as Record<string, string>)?.gstin,
            businessDivision: d.business_division as "WEB_DEV" | "DIGITAL_MKT",
            invoiceType: d.invoice_type as InvoiceEntity["invoiceType"],
            status: d.status as InvoiceEntity["status"],
            subtotalPaise: Number(d.subtotal_paise),
            discountType: d.discount_type as InvoiceEntity["discountType"],
            discountValue: Number(d.discount_value || 0),
            discountPaise: Number(d.discount_paise),
            gstEnabled: Boolean(d.gst_enabled),
            gstType: d.gst_type as InvoiceEntity["gstType"],
            gstRatePercent: Number(d.gst_rate_percent || 18),
            cgstPaise: Number(d.cgst_paise),
            sgstPaise: Number(d.sgst_paise),
            igstPaise: Number(d.igst_paise),
            totalTaxPaise: Number(d.total_tax_paise),
            totalPaise: Number(d.total_paise),
            paidPaise: Number(d.paid_paise),
            balancePaise: Number(d.balance_paise),
            issueDate: String(d.issue_date),
            dueDate: String(d.due_date),
            paymentMode: d.payment_mode as InvoiceEntity["paymentMode"],
            splitDetails: (d.split_details as SplitPaymentDetail[]) || [],
            items: (((d.items as Array<Record<string, unknown>>) || []).map((itm) => ({
              id: String(itm.id),
              invoiceId: String(itm.invoice_id),
              serviceId: itm.service_id ? String(itm.service_id) : undefined,
              description: String(itm.description),
              ratePaise: Number(itm.rate_paise),
              quantity: Number(itm.quantity),
              billingTimeline: itm.billing_timeline as InvoiceItemEntity["billingTimeline"],
              startDate: itm.start_date ? String(itm.start_date) : undefined,
              endDate: itm.end_date ? String(itm.end_date) : undefined,
              amountPaise: Number(itm.amount_paise),
            }))),
            notes: d.notes ? String(d.notes) : undefined,
            createdAt: String(d.created_at),
            updatedAt: String(d.updated_at),
          }));
        }
      }
    } catch {
      // Fall through to database store
    }
  }

  const db = getDb();
  let list = [...db.invoices];

  if (filters?.division && filters.division !== "COMBINED") {
    list = list.filter((i) => i.businessDivision === filters.division);
  }
  if (filters?.status && filters.status !== "ALL") {
    list = list.filter((i) => i.status === filters.status);
  }
  if (filters?.invoiceType && filters.invoiceType !== "ALL") {
    list = list.filter((i) => i.invoiceType === filters.invoiceType);
  }
  if (filters?.gstFilter === "GST") {
    list = list.filter((i) => i.gstEnabled);
  } else if (filters?.gstFilter === "NON_GST") {
    list = list.filter((i) => !i.gstEnabled);
  }
  if (filters?.paymentMode && filters.paymentMode !== "ALL") {
    list = list.filter((i) => i.paymentMode === filters.paymentMode);
  }
  if (filters?.customerId) {
    list = list.filter((i) => i.customerId === filters.customerId);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.customerName && i.customerName.toLowerCase().includes(q)) ||
        (i.notes && i.notes.toLowerCase().includes(q))
    );
  }

  return list;
}

export async function getInvoiceById(id: string): Promise<InvoiceEntity | null> {
  const db = getDb();
  return db.invoices.find((i) => i.id === id || i.invoiceNumber === id) || null;
}

export async function createInvoice(input: CreateInvoiceInput, actorEmail = "admin@cenexa.com"): Promise<InvoiceEntity> {
  const validated = createInvoiceSchema.parse(input);
  const db = getDb();

  // 1. Calculate item subtotals in integer paise
  const items: InvoiceItemEntity[] = validated.items.map((itm, idx) => ({
    id: `itm-new-${Date.now()}-${idx}`,
    serviceId: itm.serviceId,
    description: itm.description,
    ratePaise: itm.ratePaise,
    quantity: itm.quantity,
    billingTimeline: itm.billingTimeline,
    startDate: itm.startDate,
    endDate: itm.endDate,
    amountPaise: itm.ratePaise * itm.quantity,
  }));

  const subtotalPaise = items.reduce((acc, curr) => acc + curr.amountPaise, 0);

  // 2. Calculate discount in integer paise
  let discountPaise = 0;
  if (validated.discountType === "FLAT_RUPEE" && validated.discountValue) {
    discountPaise = rupeesToPaise(validated.discountValue);
  } else if (validated.discountType === "PERCENTAGE" && validated.discountValue) {
    discountPaise = Math.round((subtotalPaise * validated.discountValue) / 100);
  }
  discountPaise = Math.min(discountPaise, subtotalPaise);

  const discountedSubtotal = subtotalPaise - discountPaise;

  // 3. Calculate GST in integer paise
  let totalTaxPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (validated.gstEnabled) {
    const rate = validated.gstRatePercent || 18;
    totalTaxPaise = Math.round((discountedSubtotal * rate) / 100);
    if (validated.gstType === "INTER_STATE") {
      igstPaise = totalTaxPaise;
    } else {
      cgstPaise = Math.floor(totalTaxPaise / 2);
      sgstPaise = totalTaxPaise - cgstPaise;
    }
  }

  const totalPaise = discountedSubtotal + totalTaxPaise;

  // 4. Payment handling based on invoice type & payment mode
  let paidPaise = 0;
  let status: InvoiceEntity["status"] = validated.isDraft ? "PENDING" : "PENDING";

  if (validated.advanceAppliedPaise && validated.advanceAppliedPaise > 0) {
    paidPaise = Math.min(validated.advanceAppliedPaise, totalPaise);
  }

  if (validated.isDraft) {
    status = "PENDING";
  } else if (validated.invoiceType === "CREDIT" || validated.paymentMode === "CREDIT") {
    status = "PENDING";
  } else if (validated.paymentMode === "SPLIT" && validated.splitDetails && validated.splitDetails.length > 0) {
    const splitTotal = validated.splitDetails.reduce((sum, s) => sum + s.amountPaise, 0);
    paidPaise = Math.min(totalPaise, paidPaise + splitTotal);
    status = paidPaise >= totalPaise ? "PAID" : paidPaise > 0 ? "PART_PAID" : "PENDING";
  } else if (validated.paymentMode && validated.paymentMode !== "SPLIT") {
    paidPaise = totalPaise;
    status = "PAID";
  } else {
    status = paidPaise >= totalPaise ? "PAID" : paidPaise > 0 ? "PART_PAID" : "PENDING";
  }

  const balancePaise = Math.max(0, totalPaise - paidPaise);

  // Generate atomic invoice number
  const invCode = `INV-2026-${String(db.meta.invoiceSeq++).padStart(4, "0")}`;
  const customer = db.customers.find((c) => c.id === validated.customerId || c.code === validated.customerId);

  const newInvoice: InvoiceEntity = {
    id: `inv-${Date.now()}`,
    invoiceNumber: invCode,
    customerId: validated.customerId,
    customerName: customer?.companyName || "Client Business",
    customerGstin: customer?.gstin,
    businessDivision: validated.businessDivision,
    invoiceType: validated.invoiceType,
    status,
    subtotalPaise,
    discountType: validated.discountType,
    discountValue: validated.discountValue,
    discountPaise,
    gstEnabled: Boolean(validated.gstEnabled),
    gstType: validated.gstType,
    gstRatePercent: validated.gstRatePercent,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    totalPaise,
    paidPaise,
    balancePaise,
    issueDate: validated.issueDate,
    dueDate: validated.dueDate,
    paymentMode: validated.paymentMode,
    splitDetails: validated.splitDetails,
    items,
    notes: validated.notes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.invoices.unshift(newInvoice);
  saveDb(db);

  await recordAudit({
    action: "CREATE_INVOICE",
    entityType: "INVOICE",
    entityId: newInvoice.id,
    metadata: {
      invoiceNumber: newInvoice.invoiceNumber,
      totalPaise: newInvoice.totalPaise,
      customer: newInvoice.customerName,
      type: newInvoice.invoiceType,
    },
  });

  return newInvoice;
}

export async function recordInvoicePartPayment(
  invoiceId: string,
  amountPaise: number,
  mode: SplitPaymentDetail["mode"],
  reference?: string,
  actorEmail = "admin@cenexa.com"
): Promise<InvoiceEntity> {
  const db = getDb();
  const inv = db.invoices.find((i) => i.id === invoiceId || i.invoiceNumber === invoiceId);
  if (!inv) throw new Error("Invoice not found");

  const newPaid = inv.paidPaise + amountPaise;
  const newBalance = Math.max(0, inv.totalPaise - newPaid);
  const newStatus = newBalance === 0 ? "PAID" : "PART_PAID";

  const splitDetail: SplitPaymentDetail = {
    mode,
    amountPaise,
    reference,
  };

  inv.paidPaise = newPaid;
  inv.balancePaise = newBalance;
  inv.status = newStatus;
  inv.splitDetails = [...(inv.splitDetails || []), splitDetail];
  inv.updatedAt = new Date().toISOString();

  saveDb(db);

  await recordAudit({
    action: "RECORD_INVOICE_PART_PAYMENT",
    entityType: "INVOICE",
    entityId: inv.id,
    metadata: {
      invoiceNumber: inv.invoiceNumber,
      amountPaise,
      newBalance,
      mode,
    },
  });

  return inv;
}
