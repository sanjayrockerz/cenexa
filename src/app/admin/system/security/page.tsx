"use client";

import { useEffect, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { ShieldCheck, Key, Smartphone, Lock, CheckCircle2, Loader2, QrCode, AlertCircle, Eye, EyeOff, Copy } from "lucide-react";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import {
  enrollTotpFactor,
  getMfaStatus,
  verifyTotpEnrollment,
  type MfaStatusSummary,
} from "@/lib/auth/mfa";

export default function SecurityPage() {
  const [status, setStatus] = useState<MfaStatusSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showMfaModal, setShowMfaModal] = useState(false);

  // TOTP Enrolment State
  const [enrolling, setEnrolling] = useState(false);
  const [enrollData, setEnrollData] = useState<{ factorId: string; qrCode: string; uri: string } | null>(null);
  const [setupSecret, setSetupSecret] = useState("");
  const [showSetupSecret, setShowSetupSecret] = useState(false);
  const [enrollCode, setEnrollCode] = useState("");
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [verifyingEnroll, setVerifyingEnroll] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const s = await getMfaStatus();
      setStatus(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    const timer = window.setInterval(() => { void loadStatus(); }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleStartEnroll = async () => {
    setEnrollError(null);
    setEnrolling(true);
    try {
      const res = await enrollTotpFactor();
      if (!res.success || !res.factorId || !res.qrCode || !res.secret) {
        setEnrollError(res.error || "Unable to start MFA enrolment.");
      } else {
        setEnrollData({ factorId: res.factorId, qrCode: res.qrCode, uri: res.uri || "" });
        setSetupSecret(res.secret);
        setShowSetupSecret(false);
      }
    } catch {
      setEnrollError("Unable to reach Supabase Auth. Please try again.");
    } finally {
      setEnrolling(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData) return;
    setEnrollError(null);
    setVerifyingEnroll(true);
    try {
      const res = await verifyTotpEnrollment(enrollData.factorId, enrollCode);
      if (!res.success) {
        setEnrollError(res.error || "Invalid authenticator code.");
      } else {
        setEnrollData(null);
        setSetupSecret("");
        setShowSetupSecret(false);
        setEnrollCode("");
        await loadStatus();
      }
    } catch {
      setEnrollError("Unable to reach Supabase Auth. Please try again.");
    } finally {
      setVerifyingEnroll(false);
    }
  };

  const mfaUnlocked = Boolean(status?.stepUpActive);
  const isEnrolled = Boolean(status?.enrolled);

  return (
    <AdminModulePage
      title="Admin security & TOTP access control"
      description="Live Supabase Auth session verification, TOTP authenticator enrolment, and 15-minute step-up verification for confidential finance screens."
      badge="SYSTEM / SECURITY"
      primaryActionLabel={isEnrolled ? "Verify Step-Up OTP" : "Enroll Authenticator App"}
      onPrimaryAction={() => (isEnrolled ? setShowMfaModal(true) : handleStartEnroll())}
      stats={[
        { label: "TOTP Enrolment", value: loading ? "..." : isEnrolled ? "ENROLLED" : "NOT ENROLLED" },
        { label: "Step-Up Window", value: loading ? "..." : mfaUnlocked ? "UNLOCKED" : "LOCKED" },
        { label: "Unlock Duration", value: "15 Minutes" },
        { label: "Authorized Role", value: status?.role || "SUPER_ADMIN" },
      ]}
    >
      <div className="space-y-6 max-w-3xl text-xs">
        {enrollError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{enrollError}</span>
          </div>
        )}

        {/* Step-Up Status Banner */}
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
            mfaUnlocked
              ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
              : "bg-blue-50/70 border-blue-200 text-blue-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {mfaUnlocked ? (
              <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
            ) : (
              <Lock size={18} className="text-[#124BFF] flex-shrink-0" />
            )}
            <div>
              <p className="font-bold text-xs">
                {mfaUnlocked
                  ? "Confidential Financial Access: UNLOCKED"
                  : "Confidential Financial Access: LOCKED"}
              </p>
              <p className="text-[11px] opacity-80">
                {mfaUnlocked
                  ? "Active 15-minute step-up window bound to your authenticated user ID."
                  : isEnrolled
                  ? "Enter a 6-digit TOTP code from your authenticator app to unlock confidential ledgers."
                  : "Enroll a TOTP authenticator app below to enable 2-factor step-up protection."}
              </p>
            </div>
          </div>
          {isEnrolled ? (
            <button
              type="button"
              onClick={() => setShowMfaModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#124BFF] text-white font-bold hover:bg-blue-700 transition-colors flex-shrink-0"
            >
              {mfaUnlocked ? "Re-verify MFA" : "Unlock Now"}
            </button>
          ) : (
            <button
              type="button"
              disabled={enrolling}
              onClick={handleStartEnroll}
              className="px-3 py-1.5 rounded-lg bg-[#124BFF] text-white font-bold hover:bg-blue-700 transition-colors flex-shrink-0 disabled:opacity-50"
            >
              {enrolling ? "Starting..." : "Enroll TOTP"}
            </button>
          )}
        </div>

        {/* Live TOTP Enrolment Panel */}
        {enrollData && (
          <div className="p-5 rounded-xl border border-blue-200 bg-white space-y-4">
            <div className="flex items-center gap-2 font-bold text-[#0B1F40]">
              <QrCode size={16} className="text-[#124BFF]" />
              <span>Scan QR Code with Google Authenticator / Authy / 1Password</span>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <img
                src={enrollData.qrCode}
                alt="TOTP Enrolment QR Code"
                className="w-40 h-40 rounded-xl border border-slate-200 bg-white p-2"
              />
              <form onSubmit={handleVerifyEnroll} className="flex-1 space-y-3 w-full">
                <p className="text-slate-600 leading-relaxed">
                  Scan the QR code in your authenticator app, then enter the generated 6-digit code
                  to activate MFA on your Cenexa administrator account.
                </p>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                  <div className="font-bold">Manual setup key</div>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all font-mono">{showSetupSecret ? setupSecret : "••••••••••••••••"}</code>
                    <button type="button" aria-label={showSetupSecret ? "Hide setup key" : "Show setup key"} onClick={() => setShowSetupSecret((value) => !value)} className="rounded-lg p-1.5 hover:bg-amber-100">{showSetupSecret ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    <button type="button" aria-label="Copy setup key" onClick={() => navigator.clipboard?.writeText(setupSecret)} className="rounded-lg p-1.5 hover:bg-amber-100"><Copy size={14} /></button>
                  </div>
                  <p className="mt-1">Use this only if QR scanning is unavailable. Do not share it.</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    value={enrollCode}
                    onChange={(e) => setEnrollCode(e.target.value.replace(/\D/g, ""))}
                    className="h-10 w-36 px-3 text-center font-mono text-sm font-bold tracking-[0.35em] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
                  />
                  <button
                    type="submit"
                    disabled={verifyingEnroll}
                    className="h-10 px-4 rounded-xl bg-[#124BFF] text-white font-bold hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                  >
                    {verifyingEnroll && <Loader2 size={14} className="animate-spin" />}
                    <span>Confirm Enrolment</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Security Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <Key size={16} className="text-[#124BFF]" />
              <h4 className="font-bold text-[#0B1F40]">Step-up Financial TOTP</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              Viewing raw P&amp;L reports, altering GST settings, or approving refunds uses server-side TOTP verification bound to your Supabase Auth user ID.
            </p>
            <div className="pt-2 flex items-center justify-between">
              <span className="text-slate-400">Factor Status:</span>
              <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                {isEnrolled ? "Verified TOTP Active" : "Pending Enrolment"}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <Smartphone size={16} className="text-[#124BFF]" />
              <h4 className="font-bold text-[#0B1F40]">Exclusive Admin Policy</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              Portal access is strictly locked to the verified SUPER_ADMIN identity in Supabase Auth and public.admin_profiles.
            </p>
            <div className="pt-2 flex items-center justify-between">
              <span className="text-slate-400">Public Sign-up:</span>
              <span className={`font-bold px-2 py-0.5 rounded ${status?.publicSignUpDisabled === true ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50"}`}>{status?.publicSignUpDisabled === true ? "Verified Disabled" : status?.publicSignUpDisabled === false ? "Enabled — action required" : "Unable to verify"}</span>
            </div>
          </div>
        </div>

        {/* Active Session */}
        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="font-bold text-[#0B1F40] flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-600" /> Active Administrative Session
            </h4>
            <span className="text-[10px] text-slate-500 font-mono">Supabase Auth Verified</span>
          </div>

          <div className="flex items-center justify-between text-slate-600">
            <div>
              <p className="font-semibold text-slate-800">Server-Verified Session</p>
              <p className="text-[11px] text-slate-500">
                Identity: {status?.email || "cenexasystems@gmail.com"} • Role: {status?.role || "SUPER_ADMIN"}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
              Active &amp; Guarded
            </span>
          </div>
        </div>
      </div>

      <MfaStepUpDialog
        isOpen={showMfaModal}
        onClose={() => setShowMfaModal(false)}
        onSuccess={loadStatus}
      />
    </AdminModulePage>
  );
}
