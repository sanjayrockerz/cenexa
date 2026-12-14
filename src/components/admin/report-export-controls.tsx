"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import type { ReportFormat } from "@/lib/admin-controls/report-export";

export function ReportExportControls({ onExport, disabled = false, label = "Export" }: { onExport: (format: ReportFormat) => Promise<void>; disabled?: boolean; label?: string }) {
  const [format, setFormat] = useState<ReportFormat>("xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    if (busy) return;
    setError(""); setBusy(true);
    try { await onExport(format); } catch (cause) { setError(cause instanceof Error ? cause.message : "Export failed."); }
    finally { setBusy(false); }
  };
  return <div className="flex flex-wrap items-center gap-2"><label><span className="sr-only">Export format</span><select value={format} onChange={(event) => setFormat(event.target.value as ReportFormat)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs" disabled={busy}><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option></select></label><button type="button" onClick={() => void run()} disabled={disabled || busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={14} />{busy ? "Exporting…" : label}</button>{error && <span role="alert" className="text-xs text-rose-700">{error}</span>}</div>;
}
