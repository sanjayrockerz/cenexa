import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateConsolidatedEmiPdf } from "@/lib/pdf/emi-consolidated-pdf";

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

  const [{ data: plan }, { data: instRows }, { data: invRows }, { data: settings }] = await Promise.all([
    supabase.from("emi_plans").select("*").eq("id", id).maybeSingle(),
    supabase.from("emi_instalments").select("*").eq("emi_id", id).order("instalment_number"),
    supabase.from("invoices").select("emi_instalment_id, invoice_number").eq("emi_plan_id", id).neq("status", "CANCELLED"),
    supabase.from("agency_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (!plan) {
    return NextResponse.json({ error: "EMI plan not found" }, { status: 404 });
  }
  const p = plan as Record<string, unknown>;
  const insts = (instRows || []) as Record<string, unknown>[];
  const allPaid = insts.length > 0 && insts.every((i) => String(i.status) === "PAID");
  if (!allPaid && String(p.status) !== "COMPLETED") {
    return NextResponse.json(
      { error: "Consolidated EMI settlement statement is only available after full settlement." },
      { status: 400 }
    );
  }

  const { data: cus } = await supabase.from("customers").select("*").eq("id", String(p.customer_id)).maybeSingle();
  const c = (cus || {}) as Record<string, unknown>;
  const s = (settings || {}) as Record<string, unknown>;
  const invByInst = new Map<string, string>(
    ((invRows || []) as { emi_instalment_id?: string; invoice_number?: string }[])
      .filter((x) => x.emi_instalment_id)
      .map((x) => [String(x.emi_instalment_id), String(x.invoice_number)])
  );

  const bytes = await generateConsolidatedEmiPdf({
    emiNumber: String(p.emi_number || ""),
    customerName: String(c.company_name || "Customer"),
    customerCode: c.code ? String(c.code) : undefined,
    customerPhone: c.phone ? String(c.phone) : undefined,
    customerAddress: c.billing_address ? String(c.billing_address) : undefined,
    companyName: String(s.company_name || s.agency_name || "Cenexa Systems"),
    companyEmail: s.billing_email ? String(s.billing_email) : s.support_email ? String(s.support_email) : undefined,
    companyPhone: s.phone ? String(s.phone) : undefined,
    totalPrincipalPaise: Number(p.total_principal_paise || 0),
    downPaymentPaise: Number(p.down_payment_paise || 0),
    chargePaise: Number(p.charge_paise || 0),
    totalPayablePaise: Number(p.total_payable_paise || 0),
    status: String(p.status || "COMPLETED"),
    instalments: insts.map((i) => ({
      instalmentNumber: Number(i.instalment_number || 1),
      dueDate: String(i.due_date),
      amountPaise: Number(i.amount_paise || 0),
      status: String(i.status),
      paidDate: i.paid_date ? String(i.paid_date) : undefined,
      invoiceNumber: invByInst.get(String(i.id)),
    })),
  });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="EMI-Settlement-${String(p.emi_number)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
