"use client";

import { useEffect } from "react";
import { Download, X } from "lucide-react";
import type { InvoiceEntity } from "@/types/admin";

interface InvoicePrintModalProps {
  invoice: InvoiceEntity | null;
  onClose: () => void;
}

export function InvoicePrintModal({ invoice, onClose }: InvoicePrintModalProps) {
  useEffect(() => {
    if (!invoice) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); };
  }, [invoice, onClose]);
  if (!invoice) return null;

  const pdfUrl = `/api/admin/invoices/${encodeURIComponent(invoice.id)}/pdf`;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="invoice-view-title" className="fixed inset-0 z-50 flex flex-col bg-slate-950/70 p-2 sm:p-5">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
          <div className="min-w-0"><h2 id="invoice-view-title" className="truncate text-sm font-semibold text-slate-900">{invoice.invoiceNumber}</h2><p className="text-xs text-slate-500">Official invoice PDF</p></div>
          <div className="flex shrink-0 items-center gap-2">
            <a href={pdfUrl} download={`Invoice-${invoice.invoiceNumber}.pdf`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"><Download size={14} /> Download PDF</a>
            <button type="button" onClick={onClose} aria-label="Close invoice view" className="grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"><X size={18} /></button>
          </div>
        </header>
        <iframe title={`Invoice ${invoice.invoiceNumber}`} src={pdfUrl} className="min-h-0 flex-1 bg-slate-100" />
      </div>
    </div>
  );
}
