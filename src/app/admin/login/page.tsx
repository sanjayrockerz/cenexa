"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, ArrowRight, Lock, Mail, Loader2, Sparkles } from "lucide-react";
import { signInWithEmail } from "@/lib/auth/actions";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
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

      // Successful auth
      router.push("/admin");
    } catch {
      setError("Authentication error occurred. Please verify your credentials.");
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setEmail("admin@cenexa.com");
    setPassword("AdminPass@2026");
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
              Welcome back
            </h1>
            <p className="text-xs text-slate-500">
              Sign in to your private Cenexa Admin Workspace
            </p>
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
                <span className="text-[11px] text-[#124BFF] hover:underline cursor-pointer">
                  Forgot password?
                </span>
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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Remember Me & Demo Fill */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                <input
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 rounded text-[#124BFF] border-slate-300 focus:ring-[#124BFF]"
                />
                <span className="text-[11px]">Remember this browser</span>
              </label>
              <button
                type="button"
                onClick={handleFillDemo}
                className="text-[11px] font-semibold text-[#124BFF] hover:underline"
              >
                Auto-fill demo
              </button>
            </div>

            {/* Sign in Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-[#124BFF] hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Workspace</span>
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
        onSuccess={() => router.push("/admin")}
        title="Admin Two-Factor Authentication"
        description="Your account requires 2-step verification. Enter the 6-digit code from your authenticator app."
      />
    </div>
  );
}
