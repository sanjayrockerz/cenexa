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
    discountType: z.enum(["NONE", "FLAT_RUPEE", "PERCENTAGE"]).default("NONE"),
    discountValue: z.number().nonnegative().default(0),
  })).min(1).max(100),
  discountType: z.enum(["NONE", "FLAT_RUPEE", "PERCENTAGE"]).default("NONE"),
  discountValue: z.number().nonnegative().default(0),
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
      db.from("agency_settings").select("company_name, agency_name, legal_name, address_line1, address_city, address_state, address_pincode, address_country, gstin, phone, billing_email, support_email, bank_account_holder, bank_name, account_number, ifsc_code, upi_id").limit(1).maybeSingle(),
    ]);
    if (customerResult.error || settingsResult.error) return NextResponse.json({ error: "Could not load current invoice details. Retry preview." }, { status: 503 });
    if (!customerResult.data) return NextResponse.json({ error: "Select a valid customer to preview the invoice." }, { status: 400 });
    const customer = customerResult.data as Record<string, unknown>;
    if (!settingsResult.data) return NextResponse.json({ error: "Verified company invoice settings are required before previewing." }, { status: 503 });
    const settings = settingsResult.data as Record<string, unknown>;
    const companyName = String(settings.legal_name || settings.company_name || settings.agency_name || "").trim();
    if (!companyName) return NextResponse.json({ error: "Verified company invoice settings are required before previewing." }, { status: 503 });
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
      upiId: String(settings.upi_id || ""),
    };
    const customerSnapshot = {
      code: String(customer.code || ""), companyName: String(customer.company_name || ""),
      contactPerson: String(customer.contact_person || ""), phone: String(customer.phone || ""),
      email: String(customer.email || ""), billingAddress: String(customer.billing_address || ""), gstin: String(customer.gstin || ""),
    };
    const items = parsed.items.map((item, index) => {
      const gross = Math.round(item.ratePaise * item.quantity);
      const requestedDiscount = item.discountType === "FLAT_RUPEE" ? Math.round(item.discountValue * 100) : item.discountType === "PERCENTAGE" ? Math.round(gross * item.discountValue / 100) : 0;
      const discountPaise = Math.min(gross, requestedDiscount);
      return { id: `preview-service-${index + 1}`, invoiceId: "preview", description: item.description, ratePaise: item.ratePaise, quantity: item.quantity, billingTimeline: "ONE_TIME" as const, discountType: item.discountType, discountValue: item.discountValue, discountPaise, amountPaise: gross - discountPaise };
    });
    const subtotalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
    const discountRequested = parsed.discountType === "FLAT_RUPEE" ? Math.round(parsed.discountValue * 100) : parsed.discountType === "PERCENTAGE" ? Math.round(subtotalPaise * parsed.discountValue / 100) : 0;
    const discountPaise = Math.min(subtotalPaise, discountRequested);
    const taxable = subtotalPaise - discountPaise;
    const tax = parsed.gstEnabled ? Math.round(taxable * parsed.gstRatePercent / 100) : 0;
    const cgstPaise = parsed.gstType === "INTRA_STATE" ? Math.floor(tax / 2) : 0;
    const sgstPaise = parsed.gstType === "INTRA_STATE" ? tax - cgstPaise : 0;
    const igstPaise = parsed.gstType === "INTER_STATE" ? tax : 0;
    const invoice = {
      id: "unissued-preview", invoiceNumber: "DRAFT PREVIEW", customerId: parsed.customerId,
      customerName: String(customer.company_name || ""), customerGstin: String(customer.gstin || ""), businessDivision: "WEB_DEV" as const,
      invoiceType: parsed.invoiceType, status: "DRAFT" as const, subtotalPaise, discountPaise,
      gstEnabled: parsed.gstEnabled, gstType: parsed.gstType, gstRatePercent: parsed.gstRatePercent,
      cgstPaise, sgstPaise, igstPaise, totalTaxPaise: tax, totalPaise: taxable + tax,
      paidPaise: 0, balancePaise: taxable + tax, issueDate: parsed.issueDate, dueDate: parsed.dueDate || parsed.issueDate,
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
