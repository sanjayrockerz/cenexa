import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateCreditNotePdf } from "@/lib/pdf/credit-note-pdf";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: refRow } = await supabase.from("refunds").select("*").eq("id", id).maybeSingle();
  if (!refRow) {
    return NextResponse.json({ error: "Refund record not found" }, { status: 404 });
  }

  const r = refRow as Record<string, unknown>;
  if (r.status !== "PROCESSED") {
    return NextResponse.json({ error: "A cancelled refund cannot be downloaded as a valid voucher." }, { status: 409 });
  }
  const [{ data: cus }, { data: settings }, invRes, advRes, payRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", String(r.customer_id)).maybeSingle(),
    supabase.from("agency_settings").select("*").limit(1).maybeSingle(),
    r.invoice_id ? supabase.from("invoices").select("invoice_number").eq("id", String(r.invoice_id)).maybeSingle() : Promise.resolve({ data: null }),
    r.advance_order_id ? supabase.from("advance_orders").select("advance_number").eq("id", String(r.advance_order_id)).maybeSingle() : Promise.resolve({ data: null }),
    r.payment_id ? supabase.from("payments").select("payment_number").eq("id", String(r.payment_id)).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const c = (cus || {}) as Record<string, unknown>;
  const s = (settings || {}) as Record<string, unknown>;
  const invNo = (invRes.data as { invoice_number?: string } | null)?.invoice_number;
  const advNo = (advRes.data as { advance_number?: string } | null)?.advance_number;
  const payNo = (payRes.data as { payment_number?: string } | null)?.payment_number;

  const bytes = await generateCreditNotePdf({
    refundNumber: String(r.refund_number),
    refundType: String(r.refund_type || "INVOICE_REFUND"),
    refundMode: String(r.refund_mode),
    refundAmountPaise: Number(r.refund_amount_paise || 0),
    reason: String(r.reason),
    processedAt: String(r.processed_at || r.created_at),
    originalReference: invNo || advNo || "Direct Adjustment",
    paymentReference: payNo,
    companyName: String(s.company_name || s.agency_name || "Cenexa Systems"),
    companyAddress: s.address_line1 ? String(s.address_line1) : s.address ? String(s.address) : undefined,
    companyEmail: s.billing_email ? String(s.billing_email) : s.support_email ? String(s.support_email) : undefined,
    companyPhone: s.phone ? String(s.phone) : undefined,
    companyGstin: s.gstin ? String(s.gstin) : undefined,
    customerName: String(c.company_name || "Customer"),
    customerCode: c.code ? String(c.code) : undefined,
    customerAddress: c.billing_address ? String(c.billing_address) : undefined,
    customerGstin: c.gstin ? String(c.gstin) : undefined,
    approvedByEmail: auth.actorEmail,
  });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${String(r.refund_number)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
