"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

export interface ConfirmActionDialogProps {
  open: boolean;
  action: string;
  recordName: string;
  reference?: string;
  consequence: string;
  requiresReason?: boolean;
  minimumReasonLength?: number;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (reason?: string) => void | Promise<void>;
}

export function ConfirmActionDialog({ open, action, recordName, reference, consequence, requiresReason = true, minimumReasonLength = 8, busy = false, error, onCancel, onConfirm }: ConfirmActionDialogProps) {
  const [reason, setReason] = useState("");
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) { setReason(""); return; }
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);
  if (!open) return null;
  const validReason = !requiresReason || reason.trim().length >= minimumReasonLength;
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-action-title" aria-describedby="confirm-action-description" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
      <div className="flex items-start gap-3"><span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-700"><AlertTriangle size={18} /></span><div className="min-w-0 flex-1"><h2 id="confirm-action-title" className="text-base font-bold text-slate-900">{action} {recordName}?</h2><p className="mt-1 text-xs text-slate-500">{reference || "Business reference unavailable"}</p></div><button type="button" aria-label="Close confirmation" disabled={busy} onClick={onCancel} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={16} /></button></div>
      <p id="confirm-action-description" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-5 text-slate-700">{consequence}</p>
      {requiresReason && <label className="mt-4 block text-xs font-semibold text-slate-700">Reason for this action<textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" placeholder={`Explain why this change is needed (at least ${minimumReasonLength} characters).`} /></label>}
      {error && <p role="alert" className="mt-3 text-xs font-medium text-rose-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2"><button ref={cancelRef} type="button" disabled={busy} onClick={onCancel} className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Keep record</button><button type="button" disabled={busy || !validReason} onClick={() => void onConfirm(requiresReason ? reason.trim() : undefined)} className="h-9 rounded-lg bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Saving…" : `Confirm ${action.toLowerCase()}`}</button></div>
    </section>
  </div>;
}
