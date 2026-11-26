"use client";

import { useState } from "react";
import { ShieldCheck, Lock, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { verifyTotpCode } from "@/lib/auth/mfa";

interface MfaStepUpDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

export function MfaStepUpDialog({
  isOpen,
  onClose,
  onSuccess,
  title = "Security Step-Up Verification",
  description = "This financial section requires 2-factor authentication. Please enter your 6-digit authenticator code.",
}: MfaStepUpDialogProps) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (code.trim().length !== 6) {
      setError("Please enter the complete 6-digit authenticator code.");
      return;
    }

    setLoading(true);
    try {
      const res = await verifyTotpCode(code.trim());
      if (res.success) {
        setVerified(true);
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 600);
      } else {
        setError(res.error || "Invalid code. Please try again.");
      }
    } catch {
      setError("An unexpected error occurred during MFA verification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center flex-shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0B1F40]">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {verified && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 size={15} className="flex-shrink-0" />
            <span>Identity verified! Granting confidential access for 15 minutes...</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              6-Digit Authenticator Code (TOTP)
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={6}
                autoFocus
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="w-full h-11 pl-9 pr-3 text-center tracking-[0.5em] font-mono text-base font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20 focus:border-[#124BFF]"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              For local demo preview, enter <strong className="text-slate-700 font-mono">123456</strong>.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || verified}
              className="px-5 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-700 text-white text-xs font-bold transition-all flex items-center gap-2 shadow-xs disabled:opacity-50"
            >
              {loading && <Loader2 size={14} className="animate-spin" />}
              {verified ? "Verified" : "Verify & Unlock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
