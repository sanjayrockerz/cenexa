import "server-only";
import type { InvoiceEntity, InvoiceItemEntity, SplitPaymentDetail } from "@/types/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyInvoiceShareToken } from "@/lib/security/invoice-share";

export async function getPublicInvoice(invoiceNumber: string, token: string | null | undefined): Promise<InvoiceEntity | null> {
  if (!verifyInvoiceShareToken(invoiceNumber, token)) return null;
  const supabase = createAdminClient();
  if (!supabase) return null;

  const { data: row, error } = await supabase
    .from("invoices")
    .select("*")
    .eq("invoice_number", invoiceNumber)
    .not("status", "in", "(DRAFT,CANCELLED)")
    .maybeSingle();
  if (error || !row) return null;

  const invoice = row as Record<string, unknown>;
  const invoiceId = String(invoice.id);
  const customerId = String(invoice.customer_id);
  const [{ data: customer }, { data: rawItems }] = await Promise.all([
    supabase.from("customers").select("id, company_name, gstin").eq("id", customerId).maybeSingle(),
    supabase.from("invoice_items").select("*").eq("invoice_id", invoiceId).order("id", { ascending: true }),
  ]);
  const customerSnapshot = (invoice.customer_snapshot as Record<string, unknown> | null) || {};
  const companySnapshot = (invoice.company_snapshot as Record<string, unknown> | null) || {};
  const items = ((rawItems || []) as Record<string, unknown>[]).map((item): InvoiceItemEntity => ({
    id: String(item.id),
    invoiceId,
    serviceId: item.service_id ? String(item.service_id) : undefined,
    description: String(item.description || ""),
    ratePaise: Number(item.rate_paise || 0),
    quantity: Number(item.quantity || 1),
    billingTimeline: String(item.billing_timeline || "ONE_TIME") as InvoiceItemEntity["billingTimeline"],
    startDate: item.start_date ? String(item.start_date) : undefined,
    endDate: item.end_date ? String(item.end_date) : undefined,
    discountType: item.discount_type ? String(item.discount_type) as InvoiceItemEntity["discountType"] : "NONE",
    discountValue: Number(item.discount_value || 0),
    discountPaise: Number(item.discount_paise || 0),
    amountPaise: Number(item.amount_paise || 0),
  }));

  return {
    id: invoiceId,
    invoiceNumber,
    customerId,
    customerName: String(customerSnapshot.companyName || customer?.company_name || "Customer"),
    customerGstin: String(customerSnapshot.gstin || customer?.gstin || "") || undefined,
    businessDivision: String(invoice.business_division) as InvoiceEntity["businessDivision"],
    invoiceType: String(invoice.invoice_type) as InvoiceEntity["invoiceType"],
    status: String(invoice.status) as InvoiceEntity["status"],
    subtotalPaise: Number(invoice.subtotal_paise || 0),
    discountType: invoice.discount_type ? String(invoice.discount_type) as InvoiceEntity["discountType"] : undefined,
    discountValue: invoice.discount_value === null || invoice.discount_value === undefined ? undefined : Number(invoice.discount_value),
    discountPaise: Number(invoice.discount_paise || 0),
    gstEnabled: Boolean(invoice.gst_enabled),
    gstType: invoice.gst_type ? String(invoice.gst_type) as InvoiceEntity["gstType"] : undefined,
    gstRatePercent: invoice.gst_rate_percent === null || invoice.gst_rate_percent === undefined ? undefined : Number(invoice.gst_rate_percent),
    cgstPaise: Number(invoice.cgst_paise || 0),
    sgstPaise: Number(invoice.sgst_paise || 0),
    igstPaise: Number(invoice.igst_paise || 0),
    totalTaxPaise: Number(invoice.total_tax_paise || 0),
    totalPaise: Number(invoice.total_paise || 0),
    paidPaise: Number(invoice.paid_paise || 0),
    advanceAppliedPaise: Number(invoice.advance_applied_paise || 0),
    balancePaise: Number(invoice.balance_paise || 0),
    issueDate: String(invoice.issue_date || ""),
    dueDate: String(invoice.due_date || ""),
    paymentTerms: invoice.payment_terms ? String(invoice.payment_terms) : undefined,
    termsAndConditions: invoice.terms_and_conditions ? String(invoice.terms_and_conditions) : undefined,
    paymentMode: invoice.payment_mode ? String(invoice.payment_mode) as InvoiceEntity["paymentMode"] : undefined,
    splitDetails: (invoice.split_details as SplitPaymentDetail[]) || undefined,
    companySnapshot,
    customerSnapshot,
    projectId: invoice.project_id ? String(invoice.project_id) : undefined,
    agreementId: invoice.agreement_id ? String(invoice.agreement_id) : undefined,
    items,
    notes: invoice.notes ? String(invoice.notes) : undefined,
    createdAt: String(invoice.created_at || ""),
    updatedAt: String(invoice.updated_at || ""),
  };
}
