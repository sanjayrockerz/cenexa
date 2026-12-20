"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { signInWorker } from "@/lib/auth/worker-auth";

export default function WorkerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("email", email);
      fd.set("password", password);
      const res = await signInWorker(fd);
      if (!res.success) {
        setError(res.error || "Sign in failed.");
        return;
      }
      router.push("/worker");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-root min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg p-5 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 shrink-0 rounded-xl bg-[#124BFF] text-white flex items-center justify-center">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0B1F40]">Cenexa Worker Workspace</h1>
            <p className="text-sm text-slate-600">Restricted access for assigned projects, leads &amp; schedule</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="worker-email" className="block text-sm font-semibold text-slate-700 mb-1.5">Worker Email</label>
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="worker-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="worker@cenexasystems.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="worker-password" className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="worker-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="admin-action admin-action--primary w-full disabled:opacity-50"
          >
            <span>{loading ? "Signing in..." : "Sign In to Worker Portal"}</span>
            <ArrowRight size={15} />
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-600 text-center">
          Accounts are provisioned exclusively by the Cenexa administrator.
        </p>
      </div>
    </div>
  );
}
