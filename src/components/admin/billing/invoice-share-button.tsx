"use client";

import { useState } from "react";
import { Check, Copy, LoaderCircle, MessageCircle } from "lucide-react";
import { getInvoiceShareUrl } from "@/lib/data/invoices";
import { buildWhatsAppUrl, invoiceWhatsAppMessage } from "@/lib/admin-controls/whatsapp";

interface InvoiceShareButtonProps {
  invoiceId: string;
  customerName: string;
  customerPhone?: string;
  invoiceNumber: string;
  amountPaise: number;
  subtotalPaise?: number;
  taxPaise?: number;
  amountReceivedPaise?: number;
  paymentMethod?: string;
  balancePaise: number;
  status: string;
  description?: string;
  issueDate?: string;
  compact?: boolean;
}

export function InvoiceShareButton(props: InvoiceShareButtonProps) {
  const [busy, setBusy] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [sharedMessage, setSharedMessage] = useState("");
  const [fallbackWhatsAppUrl, setFallbackWhatsAppUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [error, setError] = useState("");

  async function handleShare() {
    setError("");
    setCopied(false);
    setCopiedMsg(false);
    setBusy(true);
    const popup = props.customerPhone ? window.open("about:blank", "_blank") : null;
    try {
      const url = await getInvoiceShareUrl(props.invoiceId);
      setShareUrl(url);
      const message = invoiceWhatsAppMessage({
        customerName: props.customerName,
        invoiceNumber: props.invoiceNumber,
        amountPaise: props.amountPaise,
        subtotalPaise: props.subtotalPaise,
        taxPaise: props.taxPaise,
        amountReceivedPaise: props.amountReceivedPaise,
        paymentMethod: props.paymentMethod,
        balancePaise: props.balancePaise,
        status: props.status,
        description: props.description,
        issueDate: props.issueDate,
        shareUrl: url,
      });
      setSharedMessage(message);
      const whatsappUrl = buildWhatsAppUrl(props.customerPhone, message);
      if (popup && whatsappUrl) {
        popup.opener = null;
        popup.location.href = whatsappUrl;
      } else {
        popup?.close();
        if (whatsappUrl) setFallbackWhatsAppUrl(whatsappUrl);
        else setError("The secure invoice link is ready, but no valid customer WhatsApp number is configured.");
      }
    } catch (cause) {
      popup?.close();
      setError(cause instanceof Error ? cause.message : "Could not prepare the invoice link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setError("");
    } catch {
      setError("Copy was unavailable in this browser. Select and copy the invoice link below.");
    }
  }

  async function copyMessage() {
    if (!sharedMessage) return;
    try {
      await navigator.clipboard.writeText(sharedMessage);
      setCopiedMsg(true);
      setError("");
    } catch {
      setError("Copy was unavailable in this browser.");
    }
  }

  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={handleShare}
        disabled={busy}
        className={`${props.compact ? "rounded-lg px-1.5 py-1 text-[10px] text-emerald-800 hover:bg-emerald-50" : "min-h-11 rounded-xl bg-emerald-600 px-4 text-sm text-white hover:bg-emerald-700"} inline-flex items-center justify-center gap-2 font-bold disabled:cursor-wait disabled:opacity-60`}
        title="Share a secure invoice link on WhatsApp"
        aria-label={`Share invoice ${props.invoiceNumber}`}
      >
        {busy ? <LoaderCircle size={15} className="animate-spin" /> : <MessageCircle size={15} />}
        {busy ? "Preparing link" : props.compact ? "Share" : "Share invoice on WhatsApp"}
      </button>
      {shareUrl && <div className="flex max-w-full items-center gap-2 text-[11px]">
        <a href={shareUrl} target="_blank" rel="noreferrer" className="max-w-40 truncate text-blue-700 underline" title={shareUrl}>View invoice link</a>
        <button type="button" onClick={copyLink} className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" aria-label="Copy secure invoice link">
          {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? "Copied" : "Copy link"}
        </button>
        {sharedMessage && (
          <button type="button" onClick={copyMessage} className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" aria-label="Copy WhatsApp message">
            {copiedMsg ? <Check size={13} /> : <Copy size={13} />}{copiedMsg ? "Message copied" : "Copy message"}
          </button>
        )}
        {fallbackWhatsAppUrl && <a href={fallbackWhatsAppUrl} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700">Open WhatsApp</a>}
      </div>}
      {error && <p role="status" className="max-w-56 text-center text-[10px] leading-4 text-rose-700">{error}</p>}
    </div>
  );
}
