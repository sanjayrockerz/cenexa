import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateAgreementPdf } from "@/lib/pdf/agreement-pdf";
import { fetchCompanyLogoBytes } from "@/lib/pdf/logo-helper";

export const dynamic = "force-dynamic";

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

  const [{ data: agRow, error: agreementError }, { data: settings, error: settingsError }] = await Promise.all([
    supabase.from("commercial_agreements").select("*").eq("id", id).maybeSingle(),
    supabase.from("agency_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (agreementError || settingsError) {
    return NextResponse.json({ error: "Agreement document data could not be loaded. Please retry." }, { status: 503 });
  }

  if (!agRow) {
    return NextResponse.json({ error: "Agreement not found" }, { status: 404 });
  }

  const a = agRow as Record<string, unknown>;
  const [{ data: versions, error: versionsError }, { data: cus, error: customerError }, prjRes] = await Promise.all([
    supabase
      .from("commercial_agreement_versions")
      .select("*")
      .eq("agreement_id", id)
      .order("version_number", { ascending: false }),
    supabase.from("customers").select("*").eq("id", String(a.customer_id)).maybeSingle(),
    a.project_id
      ? supabase.from("projects").select("code, name, description").eq("id", String(a.project_id)).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (versionsError || customerError) {
    return NextResponse.json({ error: "Agreement details could not be loaded. Please retry." }, { status: 503 });
  }

  const vList = (versions || []) as Record<string, unknown>[];
  const latestVersion = vList[0] || {};
  const versionId = latestVersion.id ? String(latestVersion.id) : null;

  const { data: compRows, error: componentsError } = versionId
    ? await supabase
        .from("agreement_charge_components")
        .select("*")
        .eq("agreement_version_id", versionId)
        .order("created_at", { ascending: true })
    : { data: [] };
  if (componentsError) {
    return NextResponse.json({ error: "Saved commercial components could not be loaded. Please retry." }, { status: 503 });
  }
  if (String(a.status) === "ACTIVE" && !compRows?.length) {
    return NextResponse.json({ error: "This active agreement has no saved commercial components. Correct the agreement before downloading its schedule." }, { status: 409 });
  }

  const c = (cus || {}) as Record<string, unknown>;
  const p = (prjRes.data || null) as { code?: string; name?: string; description?: string | null } | null;
  const s = (settings || {}) as Record<string, unknown>;
  const logoBytes = await fetchCompanyLogoBytes(
    supabase as unknown as Parameters<typeof fetchCompanyLogoBytes>[0],
    s.logo_path ? String(s.logo_path) : null
  );

  const compAddress = [s.address_line1, s.address_line2, s.address_city, s.address_state, s.address_pincode]
    .filter(Boolean).map(String).join(", ");

  const pdfBytes = await generateAgreementPdf(
    {
      agreementCode: String(a.agreement_code || "AGR"),
      versionNumber: Number(latestVersion.version_number || 1),
      name: String(latestVersion.name || a.name || "Commercial Agreement"),
      status: String(a.status || "DRAFT"),
      businessDivision: String(a.business_division || "WEB_DEV"),
      effectiveFrom: String(latestVersion.effective_from || a.start_date || ""),
      endDate: latestVersion.end_date ? String(latestVersion.end_date) : a.end_date ? String(a.end_date) : undefined,
      paymentTermsDays: Number(latestVersion.payment_terms_days ?? 15),
      renewalType: String(latestVersion.renewal_type || "NONE"),
      projectCode: p?.code,
      projectName: p?.name,
      projectDescription: p?.description || undefined,
      companyName: String(s.company_name || s.agency_name || "Cenexa Systems"),
      legalName: s.legal_name ? String(s.legal_name) : undefined,
      companyAddress: compAddress || undefined,
      companyEmail: s.billing_email ? String(s.billing_email) : s.support_email ? String(s.support_email) : undefined,
      companyPhone: s.phone ? String(s.phone) : undefined,
      companyGstin: s.gstin ? String(s.gstin) : undefined,
      customerName: String(c.company_name || "Customer"),
      customerCode: c.code ? String(c.code) : undefined,
      customerContact: c.contact_person ? String(c.contact_person) : undefined,
      customerAddress: c.billing_address ? String(c.billing_address) : undefined,
      customerGstin: c.gstin ? String(c.gstin) : undefined,
      components: ((compRows || []) as Record<string, unknown>[]).map((comp) => ({
        title: String(comp.description || "Service Component"),
        description: String(comp.description || ""),
        model: String(comp.billing_trigger || "SCHEDULED"),
        billingTrigger: String(comp.billing_trigger || "SCHEDULED"),
        frequency: String(comp.frequency || "ONE_TIME"),
        amountPaise: Number(comp.amount_paise || 0),
        unitRatePaise: Number(comp.amount_paise || 0),
        quantity: Number(comp.quantity || 1),
        firstBillingDate: comp.anchor_date ? String(comp.anchor_date) : undefined,
        dueTermsDays: Number(comp.due_terms_days ?? 15),
        billingCycleStart: comp.start_date ? String(comp.start_date) : undefined,
        billingCycleEnd: comp.end_date ? String(comp.end_date) : undefined,
        division: String(a.business_division || "WEB_DEV"),
      })),
      notes: latestVersion.notes ? String(latestVersion.notes) : undefined,
    },
    logoBytes
  );

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${String(a.agreement_code || "agreement")}-v${Number(latestVersion.version_number || 1)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
