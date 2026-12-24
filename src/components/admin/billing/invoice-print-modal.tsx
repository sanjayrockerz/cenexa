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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const pdfUrl = `/api/admin/invoices/${encodeURIComponent(invoice.id)}/pdf`;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-2 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-document-title"
        className="flex h-[calc(100dvh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:h-[calc(100dvh-2.5rem)]"
      >
        <header className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 px-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="invoice-document-title" className="truncate text-sm font-semibold text-slate-900">
              Invoice preview
            </h2>
            <p className="truncate text-xs text-slate-500">{invoice.invoiceNumber}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={pdfUrl}
              download={`Invoice-${invoice.invoiceNumber}.pdf`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              <Download size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Download PDF</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>
        <iframe
          key={invoice.id}
          src={`${pdfUrl}#view=FitH`}
          title={`Invoice ${invoice.invoiceNumber} PDF preview`}
          className="min-h-0 w-full flex-1 bg-white"
        />
      </section>
    </div>
  );
}
