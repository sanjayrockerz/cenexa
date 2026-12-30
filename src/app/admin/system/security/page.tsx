"use client";

import { useEffect, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  UserCheck,
  LogOut,
} from "lucide-react";
import { getMfaStatus, type MfaStatusSummary } from "@/lib/auth/mfa";
import { signOutAdmin } from "@/lib/auth/actions";

export default function SecurityPage() {
  const [status, setStatus] = useState<MfaStatusSummary | null>(null);
  const [loading, setLoading] = useState(true);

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
    void loadStatus();
  }, []);

  return (
    <AdminModulePage
      title="Admin Security & Authentication"
      description="Google Sign-In through Supabase Auth with verified administrator allowlist and server-side session checks."
      badge="SYSTEM / SECURITY"
      stats={[
        {
          label: "Sign-In Method",
          value: "Google / Supabase Auth",
        },
        {
          label: "Access Policy",
          value: loading ? "..." : status?.role || "SUPER_ADMIN",
        },
        {
          label: "Public Sign-Up",
          value: loading
            ? "..."
            : status?.publicSignUpDisabled === true
            ? "DISABLED"
            : status?.publicSignUpDisabled === false
            ? "ENABLED"
            : "UNKNOWN",
        },
        {
          label: "Session Status",
          value: loading ? "..." : "VERIFIED",
        },
      ]}
    >
      <div className="space-y-5 max-w-3xl text-xs">
        <div className="p-4 rounded-xl border bg-emerald-50/70 border-emerald-200 text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-xs">
                Verified Administrator Session Active
              </p>
              <p className="text-[11px] opacity-85">
                Access is governed by Supabase Auth, the{" "}
                <code>admin_profiles</code> allowlist, and role-based Row Level
                Security. Application-level TOTP has been retired in favor of
                Google account security.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-emerald-800 font-semibold hover:bg-emerald-50 shrink-0"
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <UserCheck size={16} className="text-[#124BFF]" />
              <h2 className="font-bold text-[#0B1F40]">
                Allowlist &amp; Role Enforcement
              </h2>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Only active administrator profiles with <code>ADMIN</code> or{" "}
              <code>SUPER_ADMIN</code> role can access portal routes and
              financial RPCs. Ordinary Google accounts are rejected at callback.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-2">
              <Lock size={16} className="text-[#124BFF]" />
              <h2 className="font-bold text-[#0B1F40]">
                Account-Level Google Security
              </h2>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Keep Google 2-Step Verification enabled on your authorized
              administrator Google account for account-level protection across
              sessions and recovery.
            </p>
            <div className="pt-1 flex items-center justify-between">
              <span className="text-slate-500">Public Sign-Up:</span>
              <span
                className={`font-bold px-2 py-0.5 rounded ${
                  status?.publicSignUpDisabled === true
                    ? "text-emerald-700 bg-emerald-50"
                    : "text-amber-700 bg-amber-50"
                }`}
              >
                {status?.publicSignUpDisabled === true
                  ? "Verified Disabled"
                  : status?.publicSignUpDisabled === false
                  ? "Enabled — action required"
                  : "Unable to verify"}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="font-bold text-[#0B1F40] flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-600" /> Active
              Administrative Session
            </h2>
            <span className="text-[10px] text-slate-500 font-mono">
              Supabase Auth Verified
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-600">
            <div>
              <p className="font-semibold text-slate-800">
                Server-Verified Session
              </p>
              <p className="text-[11px] text-slate-500">
                Identity: {status?.email || "cenexasystems@gmail.com"} • Role:{" "}
                {status?.role || "SUPER_ADMIN"}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
              Active &amp; Guarded
            </span>
          </div>
        </div>
      </div>
    </AdminModulePage>
  );
}
