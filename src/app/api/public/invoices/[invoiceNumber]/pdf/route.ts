import { NextRequest, NextResponse } from "next/server";
import { getPublicInvoice } from "@/lib/data/public-invoices";
import { generateInvoicePdf } from "@/lib/pdf/invoice-pdf";
import { generateInvoicePdf as generateLegacyInvoicePdf } from "@/lib/pdf/invoice-pdf-legacy";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCompanyLogoBytes } from "@/lib/pdf/logo-helper";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ invoiceNumber: string }> }) {
  try {
    const [{ invoiceNumber }, token] = await Promise.all([
      params,
      Promise.resolve(request.nextUrl.searchParams.get("token")),
    ]);
    const invoice = await getPublicInvoice(decodeURIComponent(invoiceNumber), token);
    if (!invoice) return NextResponse.json({ error: "Invoice link is invalid or unavailable." }, { status: 404 });

    const adminDb = createAdminClient();
    const [projectRef, agreementRef] = await Promise.all([
      invoice.projectId && adminDb ? adminDb.from("projects").select("code, name").eq("id", invoice.projectId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      invoice.agreementId && adminDb ? adminDb.from("commercial_agreements").select("agreement_code").eq("id", invoice.agreementId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);
    if (projectRef.error || agreementRef.error) return NextResponse.json({ error: "Invoice references could not be loaded." }, { status: 503 });

    const snapshot = invoice.companySnapshot as Record<string, unknown> | undefined;
    let logoPath = String(snapshot?.logoPath || "");
    if (!logoPath && adminDb) {
      const { data: settings } = await adminDb.from("agency_settings").select("logo_path").limit(1).maybeSingle();
      logoPath = String((settings as { logo_path?: string | null } | null)?.logo_path || "");
    }
    let logoBytes = adminDb && logoPath
      ? await fetchCompanyLogoBytes(adminDb as unknown as Parameters<typeof fetchCompanyLogoBytes>[0], logoPath)
      : undefined;
    if (!logoBytes) {
      try { logoBytes = new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-horizontal.png"))); }
      catch { return NextResponse.json({ error: "The invoice logo is temporarily unavailable." }, { status: 503 }); }
    }
    try { logoBytes = new Uint8Array(await sharp(Buffer.from(logoBytes)).png().toBuffer()); }
    catch { return NextResponse.json({ error: "The invoice logo could not be read." }, { status: 503 }); }

    const invoiceInput = {
      ...invoice,
      projectReference: projectRef.data ? `${projectRef.data.code} · ${projectRef.data.name}` : undefined,
      agreementReference: agreementRef.data?.agreement_code ? String(agreementRef.data.agreement_code) : undefined,
    };
    const formatVersion = String(snapshot?.documentFormatVersion || "");
    const pdfBytes = formatVersion === "CENEXA_A4_RECTANGULAR_V1"
      ? await generateInvoicePdf(invoiceInput, logoBytes)
      : await generateLegacyInvoicePdf(invoiceInput, logoBytes);
    const disposition = request.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    console.error("Public invoice document generation failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: "The invoice document could not be prepared. Please try again." }, { status: 500 });
  }
}
