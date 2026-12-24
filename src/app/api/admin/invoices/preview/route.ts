import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateInvoicePdf } from "@/lib/pdf/invoice-pdf";

export const dynamic = "force-dynamic";

const schema = z.object({
  customerId: z.string().uuid(),
  invoiceType: z.enum(["TAX_INVOICE", "ADVANCE_INVOICE"]).default("TAX_INVOICE"),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  expectedAdvancePaise: z.number().int().nonnegative().default(0),
  advanceDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  items: z.array(z.object({
    description: z.string().trim().min(1).max(500),
    ratePaise: z.number().int().nonnegative().max(100_000_000_000),
    quantity: z.number().positive().max(1_000_000),
    discountType: z.enum(["NONE", "FLAT_RUPEE", "PERCENTAGE"]).default("NONE").refine((value) => value === "NONE", "Discounts are not available for new billing."),
    discountValue: z.number().nonnegative().default(0).refine((value) => value === 0, "Discounts are not available for new billing."),
  })).min(1).max(100),
  discountType: z.enum(["NONE", "FLAT_RUPEE", "PERCENTAGE"]).default("NONE").refine((value) => value === "NONE", "Discounts are not available for new billing."),
  discountValue: z.number().nonnegative().default(0).refine((value) => value === 0, "Discounts are not available for new billing."),
  gstEnabled: z.boolean().default(false),
  gstType: z.enum(["INTRA_STATE", "INTER_STATE"]).default("INTRA_STATE"),
  gstRatePercent: z.number().min(0).max(28).default(18),
  notes: z.string().max(2000).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Billing data is unavailable." }, { status: 503 });

  try {
    const parsed = schema.parse(await request.json());
  const [customerResult, settingsResult] = await Promise.all([
      db.from("customers").select("id, code, company_name, contact_person, phone, email, billing_address, gstin").eq("id", parsed.customerId).maybeSingle(),
      db.from("agency_settings").select("company_name, agency_name, legal_name, address_line1, address_city, address_state, address_pincode, address_country, gstin, phone, billing_email, support_email, bank_account_holder, bank_name, account_number, ifsc_code, bank_branch, gpay_number, upi_id").limit(1).maybeSingle(),
    ]);
    if (customerResult.error || settingsResult.error) return NextResponse.json({ error: "Could not load current invoice details. Retry preview." }, { status: 503 });
    if (!customerResult.data) return NextResponse.json({ error: "Select a valid customer to preview the invoice." }, { status: 400 });
    const customer = customerResult.data as Record<string, unknown>;
    if (!settingsResult.data) return NextResponse.json({ error: "Verified company invoice settings are required before previewing." }, { status: 503 });
    const settings = settingsResult.data as unknown as Record<string, unknown>;
    const companyName = String(settings.legal_name || settings.company_name || settings.agency_name || "").trim();
    if (!companyName) return NextResponse.json({ error: "Verified company invoice settings are required before previewing." }, { status: 503 });
    let expectedInvoiceNumber: string | undefined;
    if (parsed.invoiceType !== "ADVANCE_INVOICE") {
      const issue = new Date(`${parsed.issueDate}T12:00:00Z`);
      const year = issue.getUTCFullYear();
      const financialYearStart = year - (issue.getUTCMonth() < 3 ? 1 : 0);
      const fy = `${String(financialYearStart).slice(-2)}${String(financialYearStart + 1).slice(-2)}`;
      const prefix = `CEN/INV/${fy}/`;
      // The SQL migration owns this private table; generated Supabase types predate it.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const untypedDb = db as any;
      const [sequenceResult, issuedResult] = await Promise.all([
        untypedDb.from("invoice_financial_year_sequences").select("last_sequence").eq("financial_year_start", financialYearStart).maybeSingle(),
        db.from("invoices").select("invoice_number").like("invoice_number", `${prefix}%`),
      ]);
      if (sequenceResult.error || issuedResult.error) return NextResponse.json({ error: "Could not determine the next invoice number. Retry preview." }, { status: 503 });
      const issuedMax = (issuedResult.data || []).reduce((max, row) => {
        const match = new RegExp(`^CEN/INV/${fy}/(\\d{3})$`).exec(String(row.invoice_number || ""));
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      const next = Math.max(Number(sequenceResult.data?.last_sequence || 0), issuedMax) + 1;
      if (next > 999) return NextResponse.json({ error: "Invoice number limit reached for this financial year." }, { status: 409 });
      expectedInvoiceNumber = `${prefix}${String(next).padStart(3, "0")}`;
    }
    const companySnapshot = {
      documentFormatVersion: "CENEXA_A4_RECTANGULAR_V1",
      companyName: String(settings.company_name || settings.agency_name || companyName).trim(),
      legalName: companyName,
      address: [settings.address_line1, settings.address_city, settings.address_state, settings.address_pincode, settings.address_country].filter(Boolean).join(", "),
      email: String(settings.billing_email || settings.support_email || ""),
      phone: String(settings.phone || ""), gstin: String(settings.gstin || ""),
      bankAccountHolder: String(settings.bank_account_holder || ""),
      bankName: String(settings.bank_name || ""),
      accountNumber: String(settings.account_number || ""),
      ifscCode: String(settings.ifsc_code || ""),
      bankBranch: String(settings.bank_branch || ""),
      gpayNumber: String(settings.gpay_number || ""),
      upiId: String(settings.upi_id || ""),
    };
    const customerSnapshot = {
      code: String(customer.code || ""), companyName: String(customer.company_name || ""),
      contactPerson: String(customer.contact_person || ""), phone: String(customer.phone || ""),
      email: String(customer.email || ""), billingAddress: String(customer.billing_address || ""), gstin: String(customer.gstin || ""),
    };
    const items = parsed.items.map((item, index) => {
      const gross = Math.round(item.ratePaise * item.quantity);
      return { id: `preview-service-${index + 1}`, invoiceId: "preview", description: item.description, ratePaise: item.ratePaise, quantity: item.quantity, billingTimeline: "ONE_TIME" as const, amountPaise: gross };
    });
    const subtotalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
    const tax = parsed.gstEnabled ? Math.round(subtotalPaise * parsed.gstRatePercent / 100) : 0;
    const cgstPaise = parsed.gstType === "INTRA_STATE" ? Math.floor(tax / 2) : 0;
    const sgstPaise = parsed.gstType === "INTRA_STATE" ? tax - cgstPaise : 0;
    const igstPaise = parsed.gstType === "INTER_STATE" ? tax : 0;
    const invoice = {
      id: "unissued-preview", invoiceNumber: expectedInvoiceNumber || "ADVANCE PREVIEW", previewOnly: true, customerId: parsed.customerId,
      customerName: String(customer.company_name || ""), customerGstin: String(customer.gstin || ""), businessDivision: "WEB_DEV" as const,
      invoiceType: parsed.invoiceType, status: "DRAFT" as const, subtotalPaise, discountPaise: 0,
      gstEnabled: parsed.gstEnabled, gstType: parsed.gstType, gstRatePercent: parsed.gstRatePercent,
      cgstPaise, sgstPaise, igstPaise, totalTaxPaise: tax, totalPaise: subtotalPaise + tax,
      paidPaise: 0, balancePaise: subtotalPaise + tax, issueDate: parsed.issueDate, dueDate: parsed.dueDate || parsed.issueDate,
      termsAndConditions: parsed.notes, items, companySnapshot, customerSnapshot,
      advanceRequestSnapshot: parsed.invoiceType === "ADVANCE_INVOICE" ? {
        requestedPaise: parsed.expectedAdvancePaise,
        receivedPaise: 0,
        balancePaise: parsed.expectedAdvancePaise,
        dueDate: parsed.advanceDueDate || parsed.issueDate,
      } : undefined,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    const logoBytes = new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-symbol.png")));
    const bytes = await generateInvoicePdf(invoice, logoBytes);
    return new NextResponse(Buffer.from(bytes), { status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=Invoice-Draft-Preview.pdf", "Cache-Control": "no-store", "X-Invoice-Preview": "unissued" } });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Check the customer, service descriptions, dates and amounts." }, { status: 400 });
    console.error("Invoice preview generation failed", error);
    return NextResponse.json({ error: "Invoice preview could not be generated. Please retry." }, { status: 500 });
  }
}
