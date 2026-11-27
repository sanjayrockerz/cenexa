"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, ShieldCheck, ArrowRight, Lock, Mail, Loader2, Sparkles, CheckCircle2 } from "lucide-react";
import { signInWithEmail, loginAsDemoAdmin } from "@/lib/auth/actions";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMfaDialog, setShowMfaDialog] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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

      // Successful auth - use full hard navigation to ensure cookie transmits cleanly
      window.location.href = "/admin";
    } catch (err: unknown) {
      console.error("Login submission error:", err);
      const message = err instanceof Error ? err.message : "Authentication error occurred. Please verify your credentials.";
      setError(message);
      setLoading(false);
    }
  };

  const handleInstantDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const result = await loginAsDemoAdmin();
      if (result.success) {
        window.location.href = "/admin";
        return;
      }
      // If server action fails, fallback directly to the HTTP route handler
      window.location.href = "/api/auth/demo-login";
    } catch {
      window.location.href = "/api/auth/demo-login";
    }
  };

  const handleFillDemo = () => {
    setEmail("admin@cenexa.com");
    setPassword("admin123");
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl p-8 space-y-6">
          {/* Logo & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#124BFF] text-white font-extrabold text-2xl shadow-md mx-auto">
              C
            </div>
            <h1 className="text-2xl font-extrabold text-[#0B1F40] tracking-tight">
              Cenexa Admin Portal
            </h1>
            <p className="text-xs text-slate-500">
              Sign in to manage agency operations, finances &amp; website content
            </p>
          </div>

          {/* Quick 1-Click Demo Access Banner */}
          <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#124BFF] flex items-center gap-1.5 uppercase tracking-wide">
                <Sparkles size={14} /> Quick Demo Access
              </span>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 size={11} /> 1-Click Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Evaluating the admin workspace? Click below for immediate access to all 24 modules with mock financial fixtures.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleInstantDemo}
                disabled={demoLoading}
                className="flex-1 h-9 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {demoLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Entering Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Enter Demo Workspace</span>
                    <ArrowRight size={13} />
                  </>
                )}
              </button>
              <a
                href="/api/auth/demo-login"
                className="h-9 px-3 rounded-lg border border-blue-300 text-[11px] font-semibold text-[#124BFF] hover:bg-blue-100/60 flex items-center justify-center transition-colors"
                title="Direct link fallback if JavaScript is blocked"
              >
                Direct Link
              </a>
            </div>
          </div>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 absolute">
              Or sign in with credentials
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <ShieldCheck size={16} className="text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">
                Email address
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="email"
                  required
                  placeholder="admin@cenexa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20 focus:border-[#124BFF] transition-all bg-white"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleFillDemo}
                  className="text-[11px] text-[#124BFF] hover:underline cursor-pointer"
                >
                  Auto-fill demo credentials
                </button>
              </div>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  required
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

            {/* Remember Me */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                <input
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 rounded text-[#124BFF] border-slate-300 focus:ring-[#124BFF]"
                />
                <span className="text-[11px]">Remember this browser</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                admin@cenexa.com / admin123
              </span>
            </div>

            {/* Sign in Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In as Administrator</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Phase 2 Security Disclosure */}
          <div className="pt-4 border-t border-slate-100 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-[10px] font-bold">
              <Sparkles size={12} />
              Phase 2 Secure Authentication Perimeter
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Protected by server-side session cookies, default-deny route middleware, and TOTP authenticator MFA step-up verification.
            </p>
          </div>
        </div>

        {/* Back Link */}
        <div className="text-center mt-6">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
          >
            ← Back to Cenexa Public Website
          </Link>
        </div>
      </div>

      {/* MFA Step-Up Dialog */}
      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => {
          window.location.href = "/admin";
        }}
        title="Admin Two-Factor Authentication"
        description="Your account requires 2-step verification. Enter the 6-digit code from your authenticator app."
      />
    </div>
  );
}
