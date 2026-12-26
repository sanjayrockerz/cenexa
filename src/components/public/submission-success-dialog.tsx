"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Copy, MessageCircle, X } from "lucide-react";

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
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    setCopyState("idle");

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;
      const focusable = [...dialog.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => !element.hasAttribute("hidden"));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.current.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocus.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overscroll-contain bg-slate-950/45 p-3 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-success-title"
        aria-describedby="submission-success-description"
        tabIndex={-1}
        className="relative max-h-[90dvh] w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl outline-none sm:p-6"
      >
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close confirmation"
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 sm:right-4 sm:top-4"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="mx-auto mt-2 grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 size={25} aria-hidden="true" />
        </div>
        <h2 id="submission-success-title" className="mt-4 pr-5 text-center text-2xl font-bold tracking-tight text-[#0B1F40]">
          {title}
        </h2>
        <p id="submission-success-description" className="mx-auto mt-2 max-w-sm text-center text-sm leading-6 text-slate-600">
          {description}
        </p>

        <div className="mt-5 space-y-4 rounded-xl bg-slate-50 p-4">
          {detail && <div className="min-w-0">
            <p className="text-xs text-slate-500">Applied for</p>
            <p className="mt-1 break-words text-sm font-semibold text-slate-900">{detail}</p>
          </div>}
          <div className={`${detail ? "border-t border-slate-200 pt-3" : ""} min-w-0`}>
            <p className="text-xs text-slate-500">Application reference</p>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <strong className="min-w-0 flex-1 break-all text-sm text-slate-900">{reference}</strong>
              <button
                type="button"
                onClick={() => void copyReference()}
                aria-label={copyState === "copied" ? "Reference copied" : "Copy application reference"}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {copyState === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              </button>
            </div>
            <p aria-live="polite" className="mt-1 min-h-4 text-xs text-slate-500">
              {copyState === "copied" ? "Reference copied." : copyState === "failed" ? "Could not copy. You can select the reference above." : ""}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5">
          {whatsappUrl && <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <MessageCircle size={17} aria-hidden="true" />Continue on WhatsApp
          </a>}
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
