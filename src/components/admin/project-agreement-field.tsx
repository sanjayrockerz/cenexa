"use client";

import { useEffect, useState } from "react";
import { FileText, LoaderCircle, Upload, X } from "lucide-react";

export async function uploadProjectAgreement(projectId: string, file: File) {
  const body = new FormData();
  body.set("file", file);
  const response = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/agreement`, { method: "POST", body });
  const result = await response.json() as { success?: boolean; filename?: string; error?: string };
  if (!response.ok) throw new Error(result.error || "Agreement upload failed.");
  return result.filename || file.name;
}

export function ProjectAgreementField({
  projectId,
  onFileChange,
}: {
  projectId?: string;
  onFileChange?: (file: File | null) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [current, setCurrent] = useState<{ filename: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/agreement`, { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((result: { agreement?: { filename: string; url: string } | null } | null) => {
        if (active && result?.agreement) setCurrent(result.agreement);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [projectId]);

  const selectFile = async (next: File | null) => {
    setError("");
    setFile(next);
    onFileChange?.(next);
    if (!next || !projectId) return;
    setBusy(true);
    try {
      const filename = await uploadProjectAgreement(projectId, next);
      const response = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/agreement`, { cache: "no-store" });
      const result = await response.json() as { agreement?: { filename: string; url: string } };
      if (result.agreement) setCurrent({ ...result.agreement, filename });
      setFile(null);
      onFileChange?.(null);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Agreement upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const removeCurrent = async () => {
    if (!projectId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/agreement`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Agreement could not be removed.");
      setCurrent(null);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Agreement could not be removed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      {current && <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><a href={current.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-2 text-sm font-medium text-blue-700 underline underline-offset-2"><FileText size={16} /> <span className="truncate">{current.filename}</span></a><button type="button" disabled={busy} onClick={() => void removeCurrent()} className="text-xs font-semibold text-rose-700 underline underline-offset-2 disabled:opacity-50">Remove agreement</button></div>}
      <div className="flex min-h-12 items-center gap-2 rounded-xl border border-dashed border-blue-200 bg-blue-50/60 px-4 py-3 text-sm text-slate-700">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          {busy ? <LoaderCircle size={18} className="animate-spin text-blue-600" /> : <Upload size={18} className="text-blue-600" />}
          <span className="truncate">{file?.name || (current ? "Replace agreement" : "Upload agreement (PDF or image)")}</span>
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => void selectFile(event.target.files?.[0] || null)} />
        </label>
        {file && !busy && <button type="button" aria-label="Remove selected file" className="rounded p-1 hover:bg-white" onClick={() => void selectFile(null)}><X size={16} /></button>}
      </div>
      <p className="text-xs text-slate-500">Private agreement files are available to authorized administrators.</p>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    </div>
  );
}
