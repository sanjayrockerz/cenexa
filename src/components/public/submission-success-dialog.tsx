"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, MessageCircle, X } from "lucide-react";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

export function SubmissionSuccessDialog({
  open,
  title,
  description,
  reference,
  detail,
  whatsappUrl,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  reference: string;
  detail?: string;
  whatsappUrl?: string;
  onClose: () => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="submission-success-title" className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
        <button ref={closeButton} type="button" onClick={onClose} aria-label="Close confirmation" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"><X size={18} /></button>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={30} aria-hidden="true" /></div>
        <h2 id="submission-success-title" className="mt-4 text-center text-2xl font-bold tracking-tight text-[#0B1F40]">{title}</h2>
        <p className="mx-auto mt-2 max-w-md text-center text-sm leading-6 text-slate-600">{description}</p>
        <div className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4 sm:p-5">
          <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"><span className="text-slate-500">Reference</span><strong className="break-all text-left text-[#0B1F40] sm:text-right">{reference}</strong></div>
          {detail && <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"><span className="text-slate-500">Details</span><strong className="text-left text-[#0B1F40] sm:text-right">{detail}</strong></div>}
          <p className="border-t border-slate-200 pt-3 text-sm">For further enquiries, <a className="font-semibold text-blue-700 underline-offset-4 hover:underline" href={`mailto:${COMPANY_PUBLIC_EMAIL}`}>contact {COMPANY_PUBLIC_EMAIL}</a>.</p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"><MessageCircle size={17} aria-hidden="true" />Continue on WhatsApp</a>}
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Continue browsing</button>
        </div>
      </section>
    </div>
  );
}
