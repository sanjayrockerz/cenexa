"use client";

import { useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { ShieldCheck, Key, Smartphone, Lock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";

export default function SecurityPage() {
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [mfaUnlocked, setMfaUnlocked] = useState(false);

  return (
    <AdminModulePage
      title="Admin security & OTP access control"
      description="Session authorization, multi-factor authentication, and step-up OTP verification for confidential finance screens."
      badge="SYSTEM / SECURITY"
      primaryActionLabel="Test Step-Up Unlock"
      onPrimaryAction={() => setShowMfaModal(true)}
      stats={[
        { label: "MFA Status", value: "ENFORCED" },
        { label: "OTP Delivery", value: "TOTP Authenticator" },
        { label: "Unlock Window", value: "15 Minutes" },
        { label: "Failed Attempts", value: "0 in 24h" },
      ]}
    >
      <div className="space-y-6 max-w-3xl text-xs">
        {/* Step-Up Status Banner */}
        <div className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
          mfaUnlocked
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
            : "bg-blue-50/70 border-blue-200 text-blue-900"
        }`}>
          <div className="flex items-center gap-2.5">
            {mfaUnlocked ? (
              <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
            ) : (
              <Lock size={18} className="text-[#124BFF] flex-shrink-0" />
            )}
            <div>
              <p className="font-bold text-xs">
                {mfaUnlocked ? "Confidential Financial Access: UNLOCKED" : "Confidential Financial Access: LOCKED"}
              </p>
              <p className="text-[11px] opacity-80">
                {mfaUnlocked
                  ? "Active 15-minute sliding session window in effect. P&L and GST records are viewable."
                  : "Accessing sensitive ledgers requires 6-digit TOTP verification."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowMfaModal(true)}
            className="px-3 py-1.5 rounded-lg bg-[#124BFF] text-white font-bold hover:bg-blue-700 transition-colors flex-shrink-0"
          >
            {mfaUnlocked ? "Re-verify MFA" : "Unlock Now"}
          </button>
        </div>

        {/* Security Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <Key size={16} className="text-[#124BFF]" />
              <h4 className="font-bold text-[#0B1F40]">Step-up Financial TOTP</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              Viewing raw P&amp;L reports, altering GST settings, or approving large refunds requires secondary 6-digit TOTP verification.
            </p>
            <div className="pt-2 flex items-center justify-between">
              <span className="text-slate-400">Current Policy:</span>
              <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">Active (15 min cache)</span>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <Smartphone size={16} className="text-[#124BFF]" />
              <h4 className="font-bold text-[#0B1F40]">Admin Role Separation</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              Initial Phase 1 &amp; 2 is strictly Admin-only. Future worker access will be restricted from all revenue and profit screens.
            </p>
            <div className="pt-2 flex items-center justify-between">
              <span className="text-slate-400">Public Sign-up:</span>
              <span className="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">Permanently Disabled</span>
            </div>
          </div>
        </div>

        {/* Active Session & Security Events */}
        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="font-bold text-[#0B1F40] flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-600" /> Active Administrative Session
            </h4>
            <span className="text-[10px] text-slate-400 font-mono">Current IP: 127.0.0.1</span>
          </div>

          <div className="flex items-center justify-between text-slate-600">
            <div>
              <p className="font-semibold text-slate-800">Next.js Edge Middleware Session</p>
              <p className="text-[11px] text-slate-400">Identity: admin@cenexa.com • Role: SUPER_ADMIN</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
              Active &amp; Guarded
            </span>
          </div>
        </div>

        {/* Phase 3 & 4 Roadmap Controls Notice */}
        <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 space-y-2">
          <div className="flex items-center gap-2 text-slate-700 font-bold">
            <AlertTriangle size={15} className="text-amber-500" />
            <span>Future Security Enhancements (Phase 3 &amp; 4 Roadmap)</span>
          </div>
          <p className="text-slate-500 text-[11px] leading-relaxed">
            Hardware security keys (FIDO2 / WebAuthn USB keys), IP range geo-fencing for administrative logins, and automated SOC2 / ISO-27001 audit export pipelines are scheduled for Phase 4 deployment.
          </p>
        </div>
      </div>

      <MfaStepUpDialog
        isOpen={showMfaModal}
        onClose={() => setShowMfaModal(false)}
        onSuccess={() => setMfaUnlocked(true)}
      />
    </AdminModulePage>
  );
}
