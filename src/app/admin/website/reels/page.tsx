"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminDialog } from "@/components/admin/admin-dialog";
import type { InstagramReelEntity, ReelPlacement } from "@/types/admin";
import { parseInstagramReelUrl } from "@/lib/utils/instagram";
import {
  Film,
  Plus,
  Play,
  Edit2,
  Archive,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Share2,
  Trash2,
} from "lucide-react";

type PlacementTab = ReelPlacement | "ARCHIVED";

export default function WebsiteReelsAdminPage() {
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<PlacementTab>("HOMEPAGE");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline Add Reel Form (matches placement UI)
  const [addUrl, setAddUrl] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [addPlacement, setAddPlacement] = useState<ReelPlacement | "BOTH">("HOMEPAGE");

  // Preview Modal
  const [previewReel, setPreviewReel] = useState<InstagramReelEntity | null>(null);

  // Edit / Replace Modal
  const [editingReel, setEditingReel] = useState<InstagramReelEntity | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editEnabled, setEditEnabled] = useState(true);

  const loadReels = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load Instagram Reels settings.");
      const data = await res.json();
      setReels(Array.isArray(data.reels) ? data.reels : []);
      setSectionVisible(data.sectionVisible !== false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load reels.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReels();
  }, []);

  const homepageReels = useMemo(() => {
    return reels
      .filter((r) => r.status !== "ARCHIVED")
      .map((r) => {
        const pl = (r.placements || []).find((p) => p.placement === "HOMEPAGE");
        return pl ? { reel: r, order: pl.displayOrder } : null;
      })
      .filter((x): x is { reel: InstagramReelEntity; order: number } => x !== null)
      .sort((a, b) => a.order - b.order);
  }, [reels]);

  const digitalMktReels = useMemo(() => {
    return reels
      .filter((r) => r.status !== "ARCHIVED")
      .map((r) => {
        const pl = (r.placements || []).find((p) => p.placement === "DIGITAL_MARKETING");
        return pl ? { reel: r, order: pl.displayOrder } : null;
      })
      .filter((x): x is { reel: InstagramReelEntity; order: number } => x !== null)
      .sort((a, b) => a.order - b.order);
  }, [reels]);

  const archivedReels = useMemo(
    () => reels.filter((r) => r.status === "ARCHIVED").sort((a, b) => a.displayOrder - b.displayOrder),
    [reels]
  );

  const activePlacementList = activeTab === "HOMEPAGE" ? homepageReels : digitalMktReels;

  const unassignedToCurrent = useMemo(() => {
    if (activeTab === "ARCHIVED") return [];
    return reels.filter(
      (r) => r.status !== "ARCHIVED" && !(r.placements || []).some((p) => p.placement === activeTab)
    );
  }, [reels, activeTab]);

  const handleToggleSection = async () => {
    setSaving(true);
    setErrorMsg(null);
    const next = !sectionVisible;
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionVisible: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update section visibility.");
      setSectionVisible(data.store.sectionVisible);
      setReels(data.store.reels);
      setNotice(next ? "Homepage Reels section is visible." : "Homepage Reels section is hidden.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error toggling section.");
    } finally {
      setSaving(false);
    }
  };

  const handleInlineAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);
    setNotice(null);

    const parsed = parseInstagramReelUrl(addUrl);
    if (!parsed) {
      setErrorMsg("Invalid Instagram Reel URL. Expected: https://www.instagram.com/reel/<id>/");
      return;
    }

    const placements: ReelPlacement[] =
      addPlacement === "BOTH" ? ["HOMEPAGE", "DIGITAL_MARKETING"] : [addPlacement];

    setSaving(true);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reelUrl: parsed.canonicalUrl,
          title: addTitle.trim() || undefined,
          enabled: true,
          placements,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add Reel.");
      setReels(data.store.reels);
      setAddUrl("");
      setAddTitle("");
      setNotice(`Added Reel to ${placements.map((p) => (p === "HOMEPAGE" ? "Homepage" : "Digital Marketing")).join(" & ")}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add Reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReel || saving) return;
    setErrorMsg(null);

    const parsed = parseInstagramReelUrl(editUrl);
    if (!parsed) {
      setErrorMsg("Invalid Instagram Reel URL.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingReel.id,
          reelUrl: parsed.canonicalUrl,
          title: editTitle.trim(),
          enabled: editEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update reel.");
      setReels(data.store.reels);
      setEditingReel(null);
      setNotice("Reel updated and persisted.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (reel: InstagramReelEntity) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reel.id,
          enabled: !reel.enabled,
          status: !reel.enabled ? "PUBLISHED" : "HIDDEN",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle publish state.");
      setReels(data.store.reels);
      setNotice(!reel.enabled ? "Reel published." : "Reel unpublished (hidden from public placements).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle publish state.");
    } finally {
      setSaving(false);
    }
  };

  const handleMoveInPlacement = async (index: number, direction: -1 | 1) => {
    if (activeTab === "ARCHIVED" || saving) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activePlacementList.length) return;

    const reordered = [...activePlacementList];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placement: activeTab,
          orderedIds: reordered.map((x) => x.reel.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reorder reels.");
      setReels(data.store.reels);
      setNotice(`Updated ${activeTab === "HOMEPAGE" ? "Homepage" : "Digital Marketing"} display order.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reorder.");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignPlacement = async (reelId: string, placement: ReelPlacement) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignPlacement: { reelId, placement } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign placement.");
      setReels(data.store.reels);
      setNotice(`Assigned Reel to ${placement === "HOMEPAGE" ? "Homepage" : "Digital Marketing"}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to assign placement.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveFromPlacement = async (reelId: string, placement: ReelPlacement) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removePlacement: { reelId, placement } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove from placement.");
      setReels(data.store.reels);
      setNotice(`Removed Reel from ${placement === "HOMEPAGE" ? "Homepage" : "Digital Marketing"} (other placements preserved).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove placement.");
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (reel: InstagramReelEntity) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    const nextStatus = reel.status === "ARCHIVED" ? "PUBLISHED" : "ARCHIVED";
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reel.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update archive status.");
      setReels(data.store.reels);
      setNotice(nextStatus === "ARCHIVED" ? "Reel archived." : "Reel restored.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update archive status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModulePage
      title="Instagram Reels"
      description="Assign Instagram Reels independently to the Homepage and Digital Marketing page with separate display ordering."
      badge="WEBSITE CMS"
    >
      <div className="space-y-6">
        {/* Placement Tabs + Homepage Visibility Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2">
            {(
              [
                { key: "HOMEPAGE", label: `Homepage (${homepageReels.length})` },
                { key: "DIGITAL_MARKETING", label: `Digital Marketing (${digitalMktReels.length})` },
                { key: "ARCHIVED", label: `Archived (${archivedReels.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  if (t.key === "HOMEPAGE" || t.key === "DIGITAL_MARKETING") {
                    setAddPlacement(t.key);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === t.key
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleToggleSection}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              sectionVisible
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            {sectionVisible ? <Eye size={14} /> : <EyeOff size={14} />}
            Homepage Section: {sectionVisible ? "Visible" : "Hidden"}
          </button>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 size={14} /> {notice}
            </span>
            <button type="button" onClick={() => setNotice(null)}><X size={14} /></button>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={14} /> {errorMsg}
            </span>
            <button type="button" onClick={() => setErrorMsg(null)}><X size={14} /></button>
          </div>
        )}

        {/* Inline Add Reel Form */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-[#0B1F40]">Add Reel</h2>
          <form onSubmit={handleInlineAdd} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
            <div className="md:col-span-5">
              <label className="block font-semibold text-slate-600 mb-1">Instagram Reel URL</label>
              <input
                type="url"
                required
                placeholder="https://www.instagram.com/reel/..."
                value={addUrl}
                onChange={(e) => setAddUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-semibold text-slate-600 mb-1">Title (optional)</label>
              <input
                type="text"
                placeholder="e.g. Billing software showcase"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Display position</label>
              <select
                value={addPlacement}
                onChange={(e) => setAddPlacement(e.target.value as ReelPlacement | "BOTH")}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                <option value="HOMEPAGE">Homepage</option>
                <option value="DIGITAL_MARKETING">Digital Marketing</option>
                <option value="BOTH">Both Pages</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 disabled:opacity-50 text-white font-bold shadow-xs"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Add Reel
              </button>
            </div>
          </form>
        </div>

        {/* Placement List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1F40]">
              {activeTab === "HOMEPAGE"
                ? "Homepage Reels"
                : activeTab === "DIGITAL_MARKETING"
                ? "Digital Marketing Reels"
                : "Archived Reels"}
            </h2>
            {activeTab !== "ARCHIVED" && unassignedToCurrent.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Assign existing:</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAssignPlacement(e.target.value, activeTab);
                      e.target.value = "";
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium"
                >
                  <option value="">Select existing Reel...</option>
                  {unassignedToCurrent.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title || r.shortcode}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading Instagram Reels...</div>
          ) : activeTab === "ARCHIVED" ? (
            archivedReels.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">No archived reels.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {archivedReels.map((reel) => (
                  <div key={reel.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{reel.title || reel.shortcode}</div>
                      <div className="text-slate-400 font-mono text-[11px]">{reel.reelUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleArchiveToggle(reel)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw size={12} /> Restore
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : activePlacementList.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No reels assigned to {activeTab === "HOMEPAGE" ? "Homepage" : "Digital Marketing"} yet. Add a Reel URL above or assign an existing Reel.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activePlacementList.map(({ reel, order }, idx) => {
                const isPublished = reel.enabled && reel.status === "PUBLISHED";
                const otherPlacement: ReelPlacement =
                  activeTab === "HOMEPAGE" ? "DIGITAL_MARKETING" : "HOMEPAGE";
                const hasOther = (reel.placements || []).some((p) => p.placement === otherPlacement);

                return (
                  <div
                    key={reel.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewReel(reel)}
                        title="Preview Reel"
                        className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center shrink-0 hover:bg-blue-100"
                      >
                        <Play size={16} />
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#0B1F40]">
                            {reel.title || `Reel ${reel.shortcode}`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPublished
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {isPublished ? "Published" : "Unpublished"}
                          </span>
                          {hasOther && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              Also on {otherPlacement === "HOMEPAGE" ? "Homepage" : "Digital Marketing"}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Display order: <strong>{order}</strong> ·{" "}
                          <a
                            href={reel.reelUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-[#124BFF] hover:underline inline-flex items-center gap-1"
                          >
                            {reel.shortcode} <ExternalLink size={10} />
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        disabled={idx === 0 || saving}
                        onClick={() => handleMoveInPlacement(idx, -1)}
                        title="Move up"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activePlacementList.length - 1 || saving}
                        onClick={() => handleMoveInPlacement(idx, 1)}
                        title="Move down"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewReel(reel)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <Film size={12} /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReel(reel);
                          setEditUrl(reel.reelUrl);
                          setEditTitle(reel.title || "");
                          setEditEnabled(reel.enabled);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleTogglePublished(reel)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
                      >
                        {isPublished ? "Unpublish" : "Publish"}
                      </button>
                      {!hasOther && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleAssignPlacement(reel.id, otherPlacement)}
                          title={`Also assign to ${otherPlacement === "HOMEPAGE" ? "Homepage" : "Digital Marketing"}`}
                          className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-[#124BFF] font-semibold hover:bg-blue-100 inline-flex items-center gap-1"
                        >
                          <Share2 size={12} /> + {otherPlacement === "HOMEPAGE" ? "Homepage" : "Digital Mkt"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleRemoveFromPlacement(reel.id, activeTab)}
                        title="Remove from this placement only"
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-semibold hover:bg-rose-50 inline-flex items-center gap-1"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleArchiveToggle(reel)}
                        title="Archive Reel"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                      >
                        <Archive size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      <AdminDialog
        open={Boolean(previewReel)}
        onClose={() => setPreviewReel(null)}
        label={previewReel ? `Preview — ${previewReel.title || previewReel.shortcode}` : "Preview Reel"}
      >
        {previewReel && (
          <div className="space-y-3">
            <div className="aspect-[9/16] max-h-[520px] mx-auto bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
              <iframe
                src={`https://www.instagram.com/reel/${previewReel.shortcode}/embed/`}
                title={previewReel.title || previewReel.shortcode}
                className="w-full h-full border-0"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewReel(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      {/* Edit / Replace Modal */}
      <AdminDialog
        open={Boolean(editingReel)}
        onClose={() => setEditingReel(null)}
        label="Edit / Replace Instagram Reel"
      >
        {editingReel && (
          <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Instagram Reel URL *</label>
              <input
                type="url"
                required
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editEnabled}
                onChange={(e) => setEditEnabled(e.target.checked)}
              />
              Published (visible on assigned public placements)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingReel(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>
    </AdminModulePage>
  );
}
