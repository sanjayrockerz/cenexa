import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { getInvoiceById } from "@/lib/data/invoices";
import { generateInvoicePdf } from "@/lib/pdf/invoice-pdf";
import { generateInvoicePdf as generateLegacyInvoicePdf } from "@/lib/pdf/invoice-pdf-legacy";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCompanyLogoBytes } from "@/lib/pdf/logo-helper";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getCenexaInvoiceLogoBytes } from "@/lib/pdf/cenexa-invoice-logo";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const invoice = await getInvoiceById(id);

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const adminDb = createAdminClient();
    const [projectRef, agreementRef, advanceResult] = await Promise.all([
      invoice.projectId && adminDb ? adminDb.from("projects").select("code, name").eq("id", invoice.projectId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      invoice.agreementId && adminDb ? adminDb.from("commercial_agreements").select("agreement_code").eq("id", invoice.agreementId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      invoice.invoiceType === "ADVANCE_INVOICE" && adminDb ? adminDb.from("advance_orders").select("total_order_value_paise, received_paise, balance_paise, next_due_date").eq("invoice_id", id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);
    if (projectRef.error || agreementRef.error || advanceResult.error) return NextResponse.json({ error: "Invoice references could not be loaded. Retry the document." }, { status: 503 });
    const invoiceInput = {
      ...invoice,
      projectReference: projectRef.data ? `${projectRef.data.code} · ${projectRef.data.name}` : undefined,
      agreementReference: agreementRef.data?.agreement_code ? String(agreementRef.data.agreement_code) : undefined,
      advanceRequestSnapshot: advanceResult.data ? {
        requestedPaise: Number(advanceResult.data.total_order_value_paise || 0),
        receivedPaise: Number(advanceResult.data.received_paise || 0),
        balancePaise: Number(advanceResult.data.balance_paise || 0),
        dueDate: advanceResult.data.next_due_date ? String(advanceResult.data.next_due_date) : undefined,
      } : undefined,
    };
    const formatVersion = String((invoice.companySnapshot as Record<string, unknown> | undefined)?.documentFormatVersion || "");
    // Existing issued documents retain their historic rendering. The new format is opt-in through the
    // immutable snapshot written at issue time, not a date heuristic that can rewrite old records.
    let logoBytes: Uint8Array;
    if (formatVersion === "CENEXA_A4_RECTANGULAR_V1") {
      logoBytes = await getCenexaInvoiceLogoBytes();
    } else {
      const compSnap = (invoice as unknown as { companySnapshot?: { logoPath?: string } }).companySnapshot;
      let logoPath = compSnap?.logoPath || "";
      if (!logoPath && adminDb) {
        const { data: settings } = await adminDb.from("agency_settings").select("logo_path").limit(1).maybeSingle();
        logoPath = (settings as { logo_path?: string | null } | null)?.logo_path || "";
      }
      const storedLogo = adminDb && logoPath
        ? await fetchCompanyLogoBytes(adminDb as unknown as Parameters<typeof fetchCompanyLogoBytes>[0], logoPath)
        : undefined;
      logoBytes = storedLogo || new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-horizontal.png")));
      try { logoBytes = new Uint8Array(await sharp(Buffer.from(logoBytes)).png().toBuffer()); }
      catch { return NextResponse.json({ error: "The historical Cenexa logo could not be read." }, { status: 503 }); }
    }

    const pdfBytes = formatVersion === "CENEXA_A4_RECTANGULAR_V1"
      ? await generateInvoicePdf(invoiceInput, logoBytes)
      : await generateLegacyInvoicePdf(invoiceInput, logoBytes);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Failed to generate invoice PDF:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
