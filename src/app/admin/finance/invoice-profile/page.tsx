import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAgencySettings } from "@/lib/data/settings";
import { InvoiceCompanyProfileForm } from "@/components/admin/billing/invoice-company-profile-form";

export const dynamic = "force-dynamic";

export default async function InvoiceCompanyProfilePage() {
  const settings = await getAgencySettings();

  return (
    <main className="mx-auto max-w-4xl space-y-5 pb-10">
      <Link href="/admin/finance/invoices/new" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> Back to invoice creation
      </Link>
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#124BFF]">Billing documents</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Company invoice profile</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Maintain the approved payment details printed on future Cenexa invoices. This focused page does not restore the retired general Settings interface.</p>
      </header>
      <InvoiceCompanyProfileForm settings={settings} />
    </main>
  );
}
