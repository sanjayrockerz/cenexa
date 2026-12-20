import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText, Receipt, ShieldCheck } from "lucide-react";
import { getPublicInvoice } from "@/lib/data/public-invoices";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invoice | Cenexa Systems",
  robots: { index: false, follow: false },
};

function formatMoney(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(paise / 100);
}

function formatDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export default async function SharedInvoicePage({ params, searchParams }: {
  params: Promise<{ invoiceNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ invoiceNumber }, { token }] = await Promise.all([params, searchParams]);
  const invoice = await getPublicInvoice(decodeURIComponent(invoiceNumber), token);
  if (!invoice) notFound();

  const pdfUrl = `/api/public/invoices/${encodeURIComponent(invoice.invoiceNumber)}/pdf?token=${encodeURIComponent(token || "")}`;
  const customer = invoice.customerSnapshot || {};

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-700"><FileText size={17} /> Cenexa Systems invoice</div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">{invoice.invoiceNumber}</h1>
            <p className="mt-1 text-sm text-slate-600">Prepared for {invoice.customerName}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={pdfUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              <Receipt size={17} /> View PDF
            </a>
            <a href={`${pdfUrl}&download=1`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#124BFF] px-5 text-sm font-semibold text-white hover:bg-blue-700">
              <Download size={17} /> Download invoice
            </a>
          </div>
        </header>

        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3 sm:p-6" aria-label="Invoice summary">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Invoice date</p><p className="mt-1 font-semibold">{formatDate(invoice.issueDate)}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment status</p><p className="mt-1 font-semibold">{invoice.balancePaise <= 0 ? "Paid" : invoice.paidPaise > 0 ? "Partially paid" : "Payment due"}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Invoice total</p><p className="mt-1 text-lg font-bold">{formatMoney(invoice.totalPaise)}</p></div>
          <div className="sm:col-span-3">
            <p className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={14} /> Secure invoice link shared by Cenexa Systems</p>
            <p className="mt-2 text-sm text-slate-600">For assistance, reply to the message that contained this link or contact the Cenexa Systems team.</p>
          </div>
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
            <div><h2 className="font-semibold">Bill to</h2><p className="mt-1 text-sm">{String(customer.contactPerson || invoice.customerName)}</p><p className="text-sm text-slate-600">{String(customer.billingAddress || "")}</p></div>
            <div className="text-left sm:text-right"><p className="text-xs text-slate-500">Due date</p><p className="font-semibold">{formatDate(invoice.dueDate)}</p></div>
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead className="bg-blue-50 text-slate-700"><tr><th className="px-5 py-3 text-left font-semibold">Description</th><th className="px-5 py-3 text-right font-semibold">Rate</th><th className="px-5 py-3 text-right font-semibold">Qty</th><th className="px-5 py-3 text-right font-semibold">Amount</th></tr></thead>
              <tbody>{invoice.items.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="px-5 py-4">{item.description}</td><td className="px-5 py-4 text-right tabular-nums">{formatMoney(item.ratePaise)}</td><td className="px-5 py-4 text-right tabular-nums">{item.quantity}</td><td className="px-5 py-4 text-right font-medium tabular-nums">{formatMoney(item.amountPaise)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="space-y-3 border-t border-slate-200 p-4 sm:hidden" aria-label="Invoice line items">
            {invoice.items.map((item) => (
              <div key={item.id} className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm">
                <p className="break-words font-semibold text-slate-800">{item.description}</p>
                <dl className="space-y-1 text-slate-600">
                  <div className="flex justify-between gap-3"><dt>Rate</dt><dd className="tabular-nums">{formatMoney(item.ratePaise)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Quantity</dt><dd className="tabular-nums">{item.quantity}</dd></div>
                  <div className="flex justify-between gap-3 border-t border-slate-100 pt-2 font-semibold text-slate-900"><dt>Amount</dt><dd className="tabular-nums">{formatMoney(item.amountPaise)}</dd></div>
                </dl>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-200 p-5 sm:p-6">
            <dl className="ml-auto max-w-sm space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Subtotal</dt><dd className="tabular-nums">{formatMoney(invoice.subtotalPaise)}</dd></div>
              {invoice.discountPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-slate-600">Discount</dt><dd className="tabular-nums">−{formatMoney(invoice.discountPaise)}</dd></div>}
              {invoice.cgstPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-slate-600">CGST</dt><dd className="tabular-nums">{formatMoney(invoice.cgstPaise)}</dd></div>}
              {invoice.sgstPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-slate-600">SGST</dt><dd className="tabular-nums">{formatMoney(invoice.sgstPaise)}</dd></div>}
              {invoice.igstPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-slate-600">IGST</dt><dd className="tabular-nums">{formatMoney(invoice.igstPaise)}</dd></div>}
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{formatMoney(invoice.totalPaise)}</dd></div>
              {invoice.paidPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-slate-600">Amount received</dt><dd className="tabular-nums">{formatMoney(invoice.paidPaise)}</dd></div>}
              {invoice.balancePaise > 0 && <div className="flex justify-between gap-4 font-semibold"><dt>Balance due</dt><dd className="tabular-nums">{formatMoney(invoice.balancePaise)}</dd></div>}
            </dl>
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-slate-500">This secure link gives access to this invoice. Please keep it within your organization.</p>
        <div className="mt-4 text-center"><Link href="/" className="text-sm font-medium text-blue-700 hover:underline">Cenexa Systems</Link></div>
      </div>
    </main>
  );
}
