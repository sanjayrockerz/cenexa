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
    const [projectRef, agreementRef] = await Promise.all([
      invoice.projectId && adminDb ? adminDb.from("projects").select("code, name").eq("id", invoice.projectId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      invoice.agreementId && adminDb ? adminDb.from("commercial_agreements").select("agreement_code").eq("id", invoice.agreementId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);
    if (projectRef.error || agreementRef.error) return NextResponse.json({ error: "Invoice references could not be loaded. Retry the document." }, { status: 503 });
    const compSnap = (invoice as unknown as { companySnapshot?: { logoPath?: string } }).companySnapshot;
    let logoPath = compSnap?.logoPath || "";
    if (!logoPath && adminDb) {
      const { data: settings } = await adminDb.from("agency_settings").select("logo_path").limit(1).maybeSingle();
      logoPath = (settings as { logo_path?: string | null } | null)?.logo_path || "";
    }
    let logoBytes =
      adminDb && logoPath
        ? await fetchCompanyLogoBytes(adminDb as unknown as Parameters<typeof fetchCompanyLogoBytes>[0], logoPath)
        : undefined;
    if (!logoBytes) {
      try {
        logoBytes = new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-horizontal.png")));
      } catch {
        return NextResponse.json({ error: "The approved Cenexa logo is not configured. Add the company logo before generating the invoice." }, { status: 503 });
      }
    }
    // Invoice PDFs embed a PNG with preserved aspect ratio; uploaded JPEG logos are normalized here.
    try { logoBytes = new Uint8Array(await sharp(Buffer.from(logoBytes)).png().toBuffer()); }
    catch { return NextResponse.json({ error: "The configured Cenexa logo could not be read. Check the company logo asset." }, { status: 503 }); }

    const invoiceInput = {
      ...invoice,
      projectReference: projectRef.data ? `${projectRef.data.code} · ${projectRef.data.name}` : undefined,
      agreementReference: agreementRef.data?.agreement_code ? String(agreementRef.data.agreement_code) : undefined,
    };
    const formatVersion = String((invoice.companySnapshot as Record<string, unknown> | undefined)?.documentFormatVersion || "");
    // Existing issued documents retain their historic rendering. The new format is opt-in through the
    // immutable snapshot written at issue time, not a date heuristic that can rewrite old records.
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
