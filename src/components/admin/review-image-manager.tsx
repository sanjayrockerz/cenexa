"use client";

import { useEffect, useState } from "react";

type Settings = {
  review_image_url?: string | null;
  review_image_alt?: string | null;
  google_review_write_url?: string | null;
  google_reviews_view_url?: string | null;
  reviews_section_visible?: boolean;
};

export function ReviewImageManager() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/admin/website/review-image", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Unable to load review settings.");
    setSettings(result);
  }
  useEffect(() => { load().catch((error) => setMessage(error.message)); }, []);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (!settings) return <div className="rounded-xl border bg-white p-6">{message || "Loading review image settings…"}</div>;
  async function save() {
    if (!settings) return;
    setBusy(true); setMessage("");
    try {
      const form = new FormData();
      if (file) form.set("file", file);
      form.set("writeUrl", settings.google_review_write_url || "");
      form.set("viewUrl", settings.google_reviews_view_url || "");
      form.set("alt", settings.review_image_alt || "");
      form.set("published", String(!!settings.reviews_section_visible));
      const response = await fetch("/api/admin/website/review-image", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Save failed.");
      setFile(null);
      await load();
      setMessage("Review image settings published.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed."); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm("Remove the public Google Reviews image? The section will be hidden.")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/website/review-image", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Removal failed.");
      setFile(null); await load(); setMessage("Review image removed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Removal failed."); }
    finally { setBusy(false); }
  }
  const image = preview || settings.review_image_url;
  return <section className="rounded-xl border border-slate-200 bg-white p-5 md:p-7 space-y-4" aria-label="Google Reviews website content">
    <div><h2 className="text-xl font-bold text-slate-900">Google Reviews — Website Content</h2><p className="text-sm text-slate-600">The public section uses one administrator managed image.</p></div>
    {image ? <img src={image} alt={settings.review_image_alt || "Current review image"} className="w-full h-auto rounded-xl border" /> : <div className="rounded-xl bg-slate-100 p-8 text-center text-slate-600">No review image published</div>}
    <div className="flex flex-wrap gap-3">
      <label className="cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold">{image ? "Replace Image" : "Upload Image"}<input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      {image && <button type="button" onClick={remove} disabled={busy} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Remove Image</button>}
    </div>
    <label className="block text-sm font-semibold">Direct Google review URL<input type="url" value={settings.google_review_write_url || ""} onChange={(event) => setSettings({ ...settings, google_review_write_url: event.target.value })} placeholder="Official direct write-review link" className="mt-1 block w-full rounded-lg border p-3 font-normal" /></label>
    <label className="block text-sm font-semibold">Google Business Profile / View Reviews URL<input type="url" value={settings.google_reviews_view_url || ""} onChange={(event) => setSettings({ ...settings, google_reviews_view_url: event.target.value })} className="mt-1 block w-full rounded-lg border p-3 font-normal" /></label>
    <label className="block text-sm font-semibold">Image alternative text<input type="text" maxLength={300} value={settings.review_image_alt || ""} onChange={(event) => setSettings({ ...settings, review_image_alt: event.target.value })} className="mt-1 block w-full rounded-lg border p-3 font-normal" /></label>
    <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!settings.reviews_section_visible} onChange={(event) => setSettings({ ...settings, reviews_section_visible: event.target.checked })} /> Show Google Reviews section on website</label>
    <button type="button" onClick={save} disabled={busy} className="w-full rounded-lg bg-blue-600 p-3 font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save & Publish"}</button>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </section>;
}
