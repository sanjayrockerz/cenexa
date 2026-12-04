import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { getInvoiceById } from "@/lib/data/invoices";
import { generateInvoicePdf } from "@/lib/pdf/invoice-pdf";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCompanyLogoBytes } from "@/lib/pdf/logo-helper";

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
    const compSnap = (invoice as unknown as { companySnapshot?: { logoPath?: string } }).companySnapshot;
    let logoPath = compSnap?.logoPath || "";
    if (!logoPath && adminDb) {
      const { data: settings } = await adminDb.from("agency_settings").select("logo_path").limit(1).maybeSingle();
      logoPath = (settings as { logo_path?: string | null } | null)?.logo_path || "";
    }
    const logoBytes =
      adminDb && logoPath
        ? await fetchCompanyLogoBytes(adminDb as unknown as Parameters<typeof fetchCompanyLogoBytes>[0], logoPath)
        : undefined;

    const pdfBytes = await generateInvoicePdf(invoice, logoBytes);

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
