import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Download, ExternalLink, ShieldCheck } from "lucide-react";
import { getPublicInvoice } from "@/lib/data/public-invoices";

export const dynamic = "force-dynamic";

const baseUrl = "https://cenexa-digital-studio.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: "Cenexa Systems | Secure Invoice",
  description: "View and download a secure invoice from Cenexa Systems.",
  openGraph: {
    title: "Cenexa Systems | Secure Invoice",
    description: "View and download a secure invoice from Cenexa Systems.",
    type: "website",
    images: [{ url: "/images/cenexa-og.png", width: 1200, height: 630, type: "image/png", alt: "Cenexa Systems" }],
  },
  twitter: { card: "summary_large_image", title: "Cenexa Systems | Secure Invoice", description: "View and download a secure invoice from Cenexa Systems.", images: ["/images/cenexa-og.png"] },
  robots: { index: false, follow: false, noarchive: true },
};

export default async function SharedInvoicePage({ params, searchParams }: {
  params: Promise<{ invoiceNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ invoiceNumber }, { token }] = await Promise.all([params, searchParams]);
  const invoice = await getPublicInvoice(decodeURIComponent(invoiceNumber), token);
  if (!invoice) notFound();
  const pdfUrl = `/api/public/invoices/${encodeURIComponent(invoice.invoiceNumber)}/pdf?token=${encodeURIComponent(token || "")}`;

  return (
    <main className="min-h-screen bg-slate-100 px-3 py-4 text-slate-900 sm:px-6 sm:py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <Image src="/images/cenexa-horizontal.png" alt="Cenexa Systems" width={2300} height={560} unoptimized className="h-9 w-auto max-w-44 object-contain" />
            <span className="hidden h-8 border-l border-slate-200 sm:block" aria-hidden="true" />
            <div className="hidden sm:block"><h1 className="text-sm font-semibold">Secure invoice</h1><p className="text-xs text-slate-500">{invoice.invoiceNumber}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <a href={pdfUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-50"><ExternalLink size={15} /> View PDF</a>
            <a href={`${pdfUrl}&download=1`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#17212b] px-3 text-sm font-semibold text-white hover:bg-slate-700"><Download size={15} /> Download</a>
          </div>
        </header>
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <p className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 text-xs text-slate-500"><ShieldCheck size={14} /> Private invoice content is available through this secure link.</p>
          <iframe title={`Invoice ${invoice.invoiceNumber}`} src={`${pdfUrl}#view=FitH`} className="h-[calc(100vh-150px)] min-h-[620px] w-full bg-slate-100" />
        </section>
      </div>
    </main>
  );
}
