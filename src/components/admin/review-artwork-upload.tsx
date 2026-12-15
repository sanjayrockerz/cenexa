"use client";

import { useState } from "react";
import Image from "next/image";

export function ReviewArtworkUpload({ reviewId, imageUrl, onUploaded }: { reviewId: string; imageUrl?: string; onUploaded: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch(`/api/admin/website/reviews/${encodeURIComponent(reviewId)}/image`, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Artwork upload failed.");
      setMessage("Review artwork updated.");
      onUploaded();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Artwork upload failed.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center gap-3" onClick={(event) => event.stopPropagation()}>
    {imageUrl && <Image src={imageUrl} alt="Current review artwork" width={96} height={64} unoptimized className="h-16 w-24 rounded-md border border-slate-200 object-cover" />}
    <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
      {busy ? "Uploading…" : imageUrl ? "Replace artwork" : "Upload artwork"}
      <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(event) => { void upload(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
    </label>
    <span className="text-[11px] text-slate-500">PNG, JPEG or WebP, up to 8 MB</span>
    {message && <span role="status" className="w-full text-xs text-slate-600">{message}</span>}
  </div>;
}
