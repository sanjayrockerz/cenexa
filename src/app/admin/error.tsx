"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Administrator route failed to render", { digest: error.digest, message: error.message });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Administrator workspace</p>
      <h1 className="mt-3 text-2xl font-bold text-slate-950">This section could not load</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">The request failed before the page finished loading. Your records were not replaced with placeholder values. Retry the section, or return to the dashboard.</p>
      {error.digest && <p className="mt-3 font-mono text-xs text-slate-500">Reference: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Retry section</button>
        <Link href="/admin" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Go to dashboard</Link>
      </div>
    </main>
  );
}
