import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdvanceOrderById } from "@/lib/data/advances";
import { getProjectById } from "@/lib/data/projects";
import { generateInvoicePdf } from "@/lib/pdf/invoice-pdf";
import type { InvoiceEntity } from "@/types/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Document service unavailable" }, { status: 503 });
  const [advance, snapshotResult] = await Promise.all([
    getAdvanceOrderById(id),
    db.from("advance_orders").select("document_snapshot").eq("id", id).maybeSingle(),
  ]);
  if (!advance || snapshotResult.error) return NextResponse.json({ error: "Advance not found" }, { status: 404 });
  const snapshot = snapshotResult.data?.document_snapshot as { company?: Record<string, unknown>; customer?: Record<string, unknown>; project_name?: string; project_code?: string; initial_amount_paise?: number; initial_received_date?: string } | null;
  if (!snapshot?.company || !snapshot.customer) return NextResponse.json({ error: "Original advance document unavailable for this historical record" }, { status: 404 });
  const first = [...advance.instalments].sort((a, b) => a.instalmentNumber - b.instalmentNumber)[0];
  if (!first) return NextResponse.json({ error: "No received advance exists" }, { status: 404 });
  if (first.status !== "PAID") return NextResponse.json({ error: "The original advance was cancelled" }, { status: 409 });
  const project = advance.projectId ? await getProjectById(advance.projectId) : null;
  const company = snapshot.company;
  const customer = snapshot.customer;
  const paidDate = snapshot.initial_received_date || first.paidDate || first.dueDate;
  const initialAmountPaise = snapshot.initial_amount_paise || first.amountPaise;
  const document: InvoiceEntity & { projectReference?: string } = {
    id: advance.id, invoiceNumber: advance.advanceNumber, customerId: advance.customerId,
    customerName: String(customer.company_name || advance.customerName || ""),
    businessDivision: advance.businessDivision, invoiceType: "ADVANCE_INVOICE", status: "PAID",
    subtotalPaise: initialAmountPaise, discountPaise: 0, gstEnabled: false,
    cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalTaxPaise: 0,
    totalPaise: initialAmountPaise, paidPaise: initialAmountPaise, balancePaise: 0,
    issueDate: paidDate, dueDate: paidDate,
    items: [{ id: first.id, description: snapshot.project_name || project?.name ? `${snapshot.project_name || project?.name} · initial advance` : "Initial advance", ratePaise: initialAmountPaise, quantity: 1, billingTimeline: "ONE_TIME", amountPaise: initialAmountPaise }],
    companySnapshot: {
      legalName: company.legal_name || company.company_name, companyName: company.company_name,
      gstin: company.gstin, registeredAddress: company.address_line1,
      email: company.billing_email || company.support_email, phone: company.phone,
      bankAccountHolder: company.bank_account_holder, bankName: company.bank_name,
      accountNumber: company.account_number, ifscCode: company.ifsc_code,
      bankBranch: company.bank_branch, gpayNumber: company.gpay_number, upiId: company.upi_id,
    },
    customerSnapshot: { companyName: customer.company_name, gstin: customer.gstin, billingAddress: customer.billing_address },
    projectReference: snapshot.project_name || project?.name ? `${snapshot.project_code || project?.code || ""} · ${snapshot.project_name || project?.name}` : undefined,
    notes: "Acknowledgement of the actual initial advance received.",
    createdAt: advance.createdAt, updatedAt: advance.updatedAt,
  };
  try {
    const logo = new Uint8Array(await readFile(path.join(process.cwd(), "public", "images", "cenexa-symbol-original.png")));
    const bytes = await generateInvoicePdf(document, logo);
    return new NextResponse(Buffer.from(bytes), { status: 200, headers: {
      "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${advance.advanceNumber}.pdf"`, "Cache-Control": "no-store",
    } });
  } catch {
    return NextResponse.json({ error: "Advance document could not be generated" }, { status: 503 });
  }
}
