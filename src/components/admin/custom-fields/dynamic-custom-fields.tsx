"use client";

import { useEffect, useState } from "react";
import {
  CustomFieldDefinition,
  CustomFieldModule,
  getCustomFieldDefinitions,
  getCustomFieldValues,
} from "@/lib/data/custom-fields";
import { Download, Loader2, Upload } from "lucide-react";

function parseFileDisplayName(val: string): string {
  if (val.startsWith("att:")) {
    const parts = val.slice(4).split("|");
    return parts[1] || "Attached file";
  }
  return val;
}

export function DynamicCustomFields({
  targetModule,
  entityId,
  values,
  onChange,
}: {
  targetModule: CustomFieldModule;
  entityId?: string;
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const [defs, setDefs] = useState<CustomFieldDefinition[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await getCustomFieldDefinitions(targetModule, true);
        if (!active) return;
        setDefs(list);
        if (entityId) {
          const existing = await getCustomFieldValues(targetModule, entityId);
          if (active && Object.keys(existing).length > 0) {
            onChange({ ...existing, ...values });
          }
        }
      } catch {
        // Non-blocking if no definitions
      }
    })();
    return () => {
      active = false;
    };
  }, [targetModule, entityId]);

  const handleFileUpload = async (def: CustomFieldDefinition, file: File) => {
    setUploadingId(def.id);
    setFileError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("definitionId", def.id);
      fd.append("targetModule", targetModule);
      if (entityId) fd.append("recordId", entityId);

      const res = await fetch("/api/admin/attachments/custom-field", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { valueToken?: string; error?: string };
      if (!res.ok || !json.valueToken) {
        const errorCode = json.error || "";
        if (errorCode === "MFA_ENROLLMENT_REQUIRED") {
          throw new Error("Authenticator setup is required before attaching an identity document. Your worker form entries are preserved; open Security Settings, complete setup, then choose the file again.");
        }
        if (errorCode === "MFA_STEP_UP_REQUIRED") {
          throw new Error("Verify your authenticator in Security Settings, then choose the file again. Your form entries are preserved.");
        }
        throw new Error(errorCode || `Failed to upload file for ${def.label}`);
      }
      onChange({ ...values, [def.id]: json.valueToken });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "File upload failed.");
    } finally {
      setUploadingId(null);
    }
  };

  const handleDownload = async (val: string) => {
    setFileError(null);
    try {
      const params = new URLSearchParams({
        token: val,
        targetModule,
      });
      if (entityId) params.set("recordId", entityId);
      const res = await fetch(`/api/admin/attachments/custom-field?${params.toString()}`);
      const json = (await res.json()) as { signedUrl?: string; error?: string };
      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error || "Unable to open attachment.");
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Unable to download attachment.");
    }
  };

  if (defs.length === 0) return null;

  return (
    <div className="pt-3 border-t border-slate-100 space-y-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Custom Fields ({targetModule})
      </div>
      {fileError && (
        <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
          {fileError}
          {(fileError.includes("Authenticator") || fileError.includes("authenticator")) && <a href="/admin/system/security" className="ml-1 inline-flex font-bold underline">Open Security Settings</a>}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {defs.map((d) => {
          const val = values[d.id] || "";
          const setVal = (v: string) => onChange({ ...values, [d.id]: v });
          return (
            <div key={d.id}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {d.label} {d.isRequired && <span className="text-rose-500">*</span>}
              </label>
              {d.fieldType === "DROPDOWN" ? (
                <select
                  required={d.isRequired}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select {d.label}...</option>
                  {d.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : d.fieldType === "FILE" ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer">
                      {uploadingId === d.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Upload size={12} />
                      )}
                      {uploadingId === d.id ? "Uploading..." : val ? "Replace File" : "Upload File"}
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        disabled={uploadingId === d.id}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(d, f);
                        }}
                      />
                    </label>
                    {val && val.startsWith("att:") && (
                      <button
                        type="button"
                        onClick={() => handleDownload(val)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-blue-50 text-[#124BFF] text-[11px] font-semibold hover:bg-blue-100"
                      >
                        <Download size={11} /> View
                      </button>
                    )}
                  </div>
                  {val && (
                    <div className="text-[10px] text-slate-500 truncate" title={parseFileDisplayName(val)}>
                      Attached: {parseFileDisplayName(val)}
                    </div>
                  )}
                  {d.isRequired && !val && (
                    <input
                      type="text"
                      required
                      value=""
                      onChange={() => {}}
                      tabIndex={-1}
                      className="sr-only"
                      aria-label={`${d.label} required`}
                    />
                  )}
                </div>
              ) : (
                <input
                  type={d.fieldType === "NUMBER" ? "number" : d.fieldType === "DATE" ? "date" : "text"}
                  required={d.isRequired}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
