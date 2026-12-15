"use client";

import { useEffect, useState } from "react";

type Settings = { google_review_write_url?: string | null; google_reviews_view_url?: string | null; reviews_section_visible?: boolean };

export function ReviewImageManager() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/admin/website/review-image", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Unable to load review settings.");
    setSettings(result);
  }
  useEffect(() => { load().catch((error) => setMessage(error.message)); }, []);
  async function save() {
    if (!settings) return;
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("writeUrl", settings.google_review_write_url || "");
      form.set("viewUrl", settings.google_reviews_view_url || "");
      form.set("alt", "Cenexa Systems customer Google reviews");
      form.set("published", String(!!settings.reviews_section_visible));
      const response = await fetch("/api/admin/website/review-image", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Save failed.");
      await load();
      setMessage("Google review link settings saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally { setBusy(false); }
  }
  if (!settings) return <div className="rounded-xl border bg-white p-6">{message || "Loading Google review settings…"}</div>;
  return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 md:p-7" aria-label="Google review link settings">
    <div><h2 className="text-xl font-bold text-slate-900">Google Review link</h2><p className="text-sm text-slate-600">The homepage button uses the review-writing URL when set, with the Google Business Profile link as a fallback.</p></div>
    <label className="block text-sm font-semibold">Google review-writing URL<input type="url" value={settings.google_review_write_url || ""} onChange={(event) => setSettings({ ...settings, google_review_write_url: event.target.value })} placeholder="Optional direct review link or share.google URL" className="mt-1 block w-full rounded-lg border p-3 font-normal" /></label>
    <label className="block text-sm font-semibold">Google Business Profile / fallback URL<input type="url" value={settings.google_reviews_view_url || ""} onChange={(event) => setSettings({ ...settings, google_reviews_view_url: event.target.value })} className="mt-1 block w-full rounded-lg border p-3 font-normal" /></label>
    <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!settings.reviews_section_visible} onChange={(event) => setSettings({ ...settings, reviews_section_visible: event.target.checked })} /> Show Google Reviews section when published reviews are available</label>
    <button type="button" onClick={save} disabled={busy} className="rounded-lg bg-blue-600 px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save Google Review Settings"}</button>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </section>;
}
