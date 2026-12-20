"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, ShieldCheck, ArrowRight, Lock, Mail, Loader2, CheckCircle2 } from "lucide-react";
import { requestPasswordReset, signInWithEmail } from "@/lib/auth/actions";
import { sanitizeAdminRedirect } from "@/lib/auth/constants";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMfaDialog, setShowMfaDialog] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [redirectTarget, setRedirectTarget] = useState("/admin");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRedirectTarget(sanitizeAdminRedirect(params.get("redirect")));
    const errParam = params.get("error");
    if (errParam === "recovery_link_expired") {
      setError("Your password recovery link has expired or is invalid. Please request a new one.");
    } else if (errParam === "invalid_callback") {
      setError("Invalid authentication callback. Please sign in or request a new recovery link.");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setResetMessage(null);

    if (forgotMode) {
      if (!email || !email.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      setLoading(true);
      try {
        const res = await requestPasswordReset(email);
        if (!res.success) {
          setError(res.message);
        } else {
          setResetMessage(res.message);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email || !email.includes("@")) {
      setError("Please enter a valid administrative email address.");
      return;
    }
    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("password", password);

      const result = await signInWithEmail(formData);

      if (!result.success) {
        setError(result.error || "Authentication failed. Access denied.");
        setLoading(false);
        return;
      }

      if (result.requiresMfa) {
        setLoading(false);
        setShowMfaDialog(true);
        return;
      }

      window.location.href = redirectTarget;
    } catch (err: unknown) {
      console.error("Login submission error:", err);
      const message =
        err instanceof Error
          ? err.message
          : "Authentication error occurred. Please verify your credentials.";
      setError(message);
      setLoading(false);
    }
  };

  return (
    <div className="admin-root min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-lg p-5 sm:p-8 space-y-6">
          {/* Logo & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#124BFF] text-white font-extrabold text-2xl shadow-md mx-auto">
              C
            </div>
            <h1 className="text-2xl font-extrabold text-[#0B1F40] tracking-tight">
              Cenexa Admin Portal
            </h1>
            <p className="text-xs text-slate-500">
              Sign in with your authorized Cenexa administrator credentials
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <ShieldCheck size={16} className="text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block font-semibold text-slate-700">
                Administrator Email
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="admin-email"
                  autoComplete="username"
                  type="email"
                  required
                  placeholder="cenexasystems@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20 focus:border-[#124BFF] transition-all bg-white"
                />
              </div>
            </div>

            {resetMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
                <span>{resetMessage}</span>
              </div>
            )}

            {!forgotMode && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="admin-password" className="block font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError(null);
                      setResetMessage(null);
                    }}
                    className="text-[11px] font-semibold text-[#124BFF] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="admin-password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    required={!forgotMode}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-10 pl-9 pr-10 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20 focus:border-[#124BFF] transition-all bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-[#124BFF] hover:bg-[#073fd4] text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{forgotMode ? "Sending recovery link..." : "Verifying credentials..."}</span>
                </>
              ) : (
                <>
                  <span>{forgotMode ? "Send Password Recovery Link" : "Sign In as Administrator"}</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>

            {forgotMode && (
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError(null);
                  setResetMessage(null);
                }}
                className="w-full text-center text-[11px] font-semibold text-slate-500 hover:text-[#124BFF] cursor-pointer"
              >
                ← Back to password sign in
              </button>
            )}
          </form>

          <div className="pt-4 border-t border-slate-100 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-[10px] font-bold">
              <ShieldCheck size={12} />
              Supabase Authenticated Access
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Protected by Supabase Auth, server-side session verification, role-based RLS, and TOTP MFA step-up.
            </p>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
          >
            ← Back to Cenexa Public Website
          </Link>
        </div>
      </div>

      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => {
          window.location.href = redirectTarget;
        }}
        title="Admin Two-Factor Authentication"
        description="Your account requires 2-step verification. Enter the 6-digit code from your authenticator app."
      />
    </div>
  );
}
