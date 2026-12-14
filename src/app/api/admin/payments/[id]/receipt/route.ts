import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCompanyLogoBytes } from "@/lib/pdf/logo-helper";
import { generatePaymentReceiptPdf } from "@/lib/pdf/payment-receipt-pdf";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  try {
    const { id } = await context.params;
    const { data: pay, error: paymentError } = await db.from("payments").select("*").eq("id", id).maybeSingle();
    if (paymentError) return NextResponse.json({ error: "Payment record could not be loaded." }, { status: 503 });
    if (!pay) return NextResponse.json({ error: "Payment receipt not found." }, { status: 404 });
    const payment = pay as Record<string, unknown>;
    if (payment.reversed_at) return NextResponse.json({ error: "A reversed payment cannot produce an active receipt." }, { status: 409 });
    const paymentId = String(payment.id);
    const [{ data: customer }, { data: settings }, advanceInstResult] = await Promise.all([
      db.from("customers").select("id, code, company_name").eq("id", String(payment.customer_id)).maybeSingle(),
      db.from("agency_settings").select("agency_name, company_name, legal_name, address_line1, address_line2, address_city, address_state, address_pincode, billing_email, support_email, phone, gstin, bank_name, account_number, bank_account_holder, ifsc_code, upi_id, logo_path").limit(1).maybeSingle(),
      payment.allocation_type === "ADVANCE_DEPOSIT" || payment.allocation_type === "ADVANCE_SETTLEMENT"
        ? db.from("advance_instalments").select("advance_id").eq("payment_id", paymentId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (!customer) return NextResponse.json({ error: "Payment customer could not be resolved." }, { status: 409 });
    const linkedInvoiceId = payment.invoice_id ? String(payment.invoice_id) : null;
    const linkedAdvanceId = advanceInstResult.data?.advance_id ? String(advanceInstResult.data.advance_id) : null;
    const [{ data: invoice }, { data: advance }] = await Promise.all([
      linkedInvoiceId ? db.from("invoices").select("invoice_number, balance_paise").eq("id", linkedInvoiceId).maybeSingle() : Promise.resolve({ data: null }),
      linkedAdvanceId ? db.from("advance_orders").select("advance_number, balance_paise").eq("id", linkedAdvanceId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const cfg = (settings || {}) as Record<string, unknown>;
    const companyAddress = [cfg.address_line1, cfg.address_line2, cfg.address_city, cfg.address_state, cfg.address_pincode].filter(Boolean).map(String).join(", ");
    let logo = cfg.logo_path ? await fetchCompanyLogoBytes(db as never, String(cfg.logo_path)) : undefined;
    if (!logo) logo = new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-horizontal.png")));
    logo = new Uint8Array(await sharp(Buffer.from(logo)).png().toBuffer());
    const linkedDocument = invoice ? `Invoice ${invoice.invoice_number}` : advance ? `Advance ${advance.advance_number}` : undefined;
    const remaining = invoice ? Number(invoice.balance_paise) : advance ? Number(advance.balance_paise) : undefined;
    const bytes = await generatePaymentReceiptPdf({
      companyName: String(cfg.company_name || cfg.agency_name || "Cenexa Systems"),
      legalName: cfg.legal_name ? String(cfg.legal_name) : undefined,
      companyAddress: companyAddress || undefined,
      companyEmail: cfg.billing_email ? String(cfg.billing_email) : cfg.support_email ? String(cfg.support_email) : undefined,
      companyPhone: cfg.phone ? String(cfg.phone) : undefined,
      companyGstin: cfg.gstin ? String(cfg.gstin) : undefined,
      bankName: cfg.bank_name ? String(cfg.bank_name) : undefined,
      accountNumber: cfg.account_number ? String(cfg.account_number) : undefined,
      ifscCode: cfg.ifsc_code ? String(cfg.ifsc_code) : undefined,
      upiId: cfg.upi_id ? String(cfg.upi_id) : undefined,
      customerName: String(customer.company_name),
      customerCode: customer.code ? String(customer.code) : undefined,
      paymentNumber: String(payment.payment_number),
      paymentDate: String(payment.payment_date),
      paymentMode: String(payment.payment_mode),
      amountPaise: Number(payment.amount_paise),
      referenceNote: payment.reference_note ? String(payment.reference_note) : undefined,
      allocationLabel: String(payment.allocation_type),
      linkedDocument,
      remainingBalancePaise: remaining,
    }, logo);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${String(payment.payment_number)}-receipt.pdf"`,
        "Cache-Control": "no-store, private",
      },
    });
  } catch (error) {
    console.error("Payment receipt generation failed", error);
    return NextResponse.json({ error: "Receipt could not be generated from the recorded payment. Please retry." }, { status: 500 });
  }
}
