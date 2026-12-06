"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Application failed to render", { digest: error.digest, message: error.message });
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">
        <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Cenexa Systems</p>
          <h1 className="mt-3 text-2xl font-bold">The page hit a temporary error</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Retry the page. If it happens again, share the reference below with your administrator. No financial values have been substituted.</p>
          {error.digest && <p className="mt-3 font-mono text-xs text-slate-500">Reference: {error.digest}</p>}
          <button type="button" onClick={reset} className="mt-6 w-fit rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Retry page</button>
        </main>
      </body>
    </html>
  );
}
