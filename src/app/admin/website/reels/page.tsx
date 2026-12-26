"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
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
  ImagePlus,
  Video,
} from "lucide-react";

type ManagementTab = ReelPlacement | "ALL";

export default function WebsiteReelsAdminPage() {
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ManagementTab>("HOMEPAGE");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline Add Reel Form
  const [addUrl, setAddUrl] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [addVideoUrl, setAddVideoUrl] = useState("");
  const [uploadingAddVideo, setUploadingAddVideo] = useState(false);
  const [addPlacement, setAddPlacement] = useState<ReelPlacement | "BOTH">("HOMEPAGE");

  // Preview Modal
  const [previewReel, setPreviewReel] = useState<InstagramReelEntity | null>(null);

  // Edit / Replace Modal
  const [editingReel, setEditingReel] = useState<InstagramReelEntity | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editThumbnailUrl, setEditThumbnailUrl] = useState("");
  const [editVideoUrl, setEditVideoUrl] = useState("");
  const [editPlacements, setEditPlacements] = useState<ReelPlacement[]>([]);
  const [editEnabled, setEditEnabled] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const editUrlInputRef = useRef<HTMLInputElement>(null);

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

  // Escape-key dismissal & focus management for modals
  useEffect(() => {
    if (!editingReel && !previewReel) return;
    if (editingReel) {
      window.setTimeout(() => editUrlInputRef.current?.focus(), 20);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (editingReel && !saving) setEditingReel(null);
        else if (previewReel) setPreviewReel(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [editingReel, previewReel, saving]);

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

  const allReelsSorted = useMemo(
    () => [...reels].sort((a, b) => a.displayOrder - b.displayOrder),
    [reels]
  );

  const activePlacementList = activeTab === "HOMEPAGE" ? homepageReels : digitalMktReels;

  const unassignedToCurrent = useMemo(() => {
    if (activeTab === "ALL") return [];
    return reels.filter(
      (r) => r.status !== "ARCHIVED" && !(r.placements || []).some((p) => p.placement === activeTab)
    );
  }, [reels, activeTab]);

  const openEditModal = (reel: InstagramReelEntity) => {
    setEditingReel(reel);
    setEditUrl(reel.reelUrl);
    setEditTitle(reel.title || "");
    setEditThumbnailUrl(reel.thumbnailUrl || "");
    setEditVideoUrl(reel.videoUrl || "");
    setEditPlacements((reel.placements || []).map((p) => p.placement));
    setEditEnabled(reel.enabled && reel.status === "PUBLISHED");
    setEditError(null);
  };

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
          videoUrl: addVideoUrl.trim() || undefined,
          enabled: true,
          placements,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add Reel.");
      setReels(data.store.reels);
      setAddUrl("");
      setAddTitle("");
      setAddVideoUrl("");
      setNotice(`Added Reel to ${placements.map((p) => (p === "HOMEPAGE" ? "Homepage" : "Digital Marketing")).join(" & ")}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add Reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddVideoUpload = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadingAddVideo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-video", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.videoUrl) throw new Error(data.error || "Video upload failed.");
      setAddVideoUrl(data.videoUrl);
      setNotice("Original video uploaded. Add the reel to save its native playback source.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setUploadingAddVideo(false);
    }
  };

  const handleThumbnailUpload = async (file: File | null) => {
    if (!file) return;
    setEditError(null);
    setUploadingThumb(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/website/reels/thumbnail", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.thumbnailUrl) throw new Error(data.error || "Thumbnail upload failed.");
      setEditThumbnailUrl(data.thumbnailUrl);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Thumbnail upload failed.");
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleVideoUpload = async (file: File | null) => {
    if (!file) return;
    setEditError(null);
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-video", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.videoUrl) throw new Error(data.error || "Video upload failed.");
      setEditVideoUrl(data.videoUrl);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReel || saving) return;
    setEditError(null);

    const parsed = parseInstagramReelUrl(editUrl);
    if (!parsed) {
      setEditError("Invalid Instagram Reel URL. Expected: https://www.instagram.com/reel/<id>/");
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
          thumbnailUrl: editThumbnailUrl.trim() || null,
          videoUrl: editVideoUrl.trim() || null,
          enabled: editEnabled,
          status: editEnabled ? "PUBLISHED" : "HIDDEN",
          placements: editPlacements,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update reel.");
      setReels(data.store.reels);
      setEditingReel(null);
      setNotice("Reel updated and saved to database.");
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (reel: InstagramReelEntity) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    const nextEnabled = !(reel.enabled && reel.status === "PUBLISHED");
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reel.id,
          enabled: nextEnabled,
          status: nextEnabled ? "PUBLISHED" : "HIDDEN",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle publish state.");
      setReels(data.store.reels);
      setNotice(nextEnabled ? "Reel published globally." : "Reel unpublished (hidden from all public placements).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle publish state.");
    } finally {
      setSaving(false);
    }
  };

  const handleMoveInPlacement = async (index: number, direction: -1 | 1) => {
    if (activeTab === "ALL" || saving) return;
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

  const toggleEditPlacement = (pl: ReelPlacement) => {
    setEditPlacements((prev) => (prev.includes(pl) ? prev.filter((x) => x !== pl) : [...prev, pl]));
  };

  return (
    <AdminModulePage
      title="Instagram Reels"
      description="Manage Homepage, Digital Marketing, and global Instagram Reels independently with optional thumbnails and video previews."
      badge="WEBSITE CMS"
    >
      <div className="space-y-6">
        {/* Placement Tabs + Homepage Visibility Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "HOMEPAGE", label: `Homepage (${homepageReels.length})` },
                { key: "DIGITAL_MARKETING", label: `Digital Marketing (${digitalMktReels.length})` },
                { key: "ALL", label: `All Reels (${allReelsSorted.length})` },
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
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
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
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-semibold text-slate-600 mb-1">Title (optional)</label>
              <input
                type="text"
                placeholder="e.g. Billing software showcase"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Display position</label>
              <select
                value={addPlacement}
                onChange={(e) => setAddPlacement(e.target.value as ReelPlacement | "BOTH")}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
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
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-[#124BFF] hover:bg-blue-600 disabled:opacity-50 text-white font-bold shadow-xs cursor-pointer"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Add Reel
              </button>
            </div>
            <div className="md:col-span-12">
              <label className="block font-semibold text-slate-600 mb-1">Authorized original video (optional)</label>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleAddVideoUpload(e.target.files?.[0] || null)}
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold"
              />
              <p className="mt-1 text-[11px] text-slate-500">{uploadingAddVideo ? "Uploading video…" : addVideoUrl ? "Original video ready for native muted autoplay." : "Upload an MP4 or WebM to enable native playback. No video will be invented or duplicated."}</p>
            </div>
          </form>
        </div>

        {/* Placement / All Reels List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1F40]">
              {activeTab === "HOMEPAGE"
                ? "Homepage Reels"
                : activeTab === "DIGITAL_MARKETING"
                ? "Digital Marketing Reels"
                : "All Instagram Reels"}
            </h2>
            {activeTab !== "ALL" && unassignedToCurrent.length > 0 && (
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
          ) : activeTab === "ALL" ? (
            allReelsSorted.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">No Instagram Reels saved yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {allReelsSorted.map((reel) => {
                  const isPublished = reel.enabled && reel.status === "PUBLISHED";
                  const pls = (reel.placements || []).map((p) => p.placement);
                  return (
                    <div
                      key={reel.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewReel(reel)}
                          className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center shrink-0 hover:bg-blue-100"
                        >
                          <Play size={16} />
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#0B1F40]">{reel.title || `Reel ${reel.shortcode}`}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                reel.status === "ARCHIVED"
                                  ? "bg-slate-100 text-slate-600 border-slate-200"
                                  : isPublished
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {reel.status === "ARCHIVED" ? "Archived" : isPublished ? "Published" : "Unpublished"}
                            </span>
                            {pls.includes("HOMEPAGE") && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                Homepage
                              </span>
                            )}
                            {pls.includes("DIGITAL_MARKETING") && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
                                Digital Marketing
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono">{reel.reelUrl}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => openEditModal(reel)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          <Edit2 size={12} /> Edit
                        </button>
                        {reel.status !== "ARCHIVED" && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleTogglePublished(reel)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
                          >
                            {isPublished ? "Unpublish" : "Publish"}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleArchiveToggle(reel)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          {reel.status === "ARCHIVED" ? <><RotateCcw size={12} /> Restore</> : <><Archive size={12} /> Archive</>}
                        </button>
                      </div>
                    </div>
                  );
                })}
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
                        onClick={() => openEditModal(reel)}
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
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {previewReel && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewReel(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${previewReel.title || previewReel.shortcode}`}
            className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0B1F40] truncate">
                {previewReel.title || previewReel.shortcode}
              </h3>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewReel(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="aspect-[9/16] max-h-[500px] mx-auto bg-slate-950 rounded-xl overflow-hidden border border-slate-200">
              {previewReel.videoUrl ? (
                <video
                  src={previewReel.videoUrl}
                  poster={previewReel.thumbnailUrl}
                  controls
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <iframe
                  src={`https://www.instagram.com/reel/${previewReel.shortcode}/embed/`}
                  title={previewReel.title || previewReel.shortcode}
                  className="w-full h-full border-0 bg-white"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <a
                href={previewReel.reelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#124BFF] hover:underline inline-flex items-center gap-1"
              >
                Open on Instagram <ExternalLink size={12} />
              </a>
              <button
                type="button"
                onClick={() => setPreviewReel(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Redesigned Edit Instagram Reel Modal */}
      {editingReel && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setEditingReel(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-reel-modal-title"
            className="w-full max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 id="edit-reel-modal-title" className="text-lg font-bold text-[#0B1F40]">
                Edit Instagram Reel
              </h2>
              <button
                type="button"
                aria-label="Close Edit Instagram Reel modal"
                disabled={saving}
                onClick={() => setEditingReel(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4 text-xs">
              {editError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label htmlFor="edit-reel-url" className="block font-semibold text-slate-700 mb-1.5">
                  Instagram Reel URL <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={editUrlInputRef}
                  id="edit-reel-url"
                  type="url"
                  required
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label htmlFor="edit-reel-title" className="block font-semibold text-slate-700 mb-1.5">
                  Title
                </label>
                <input
                  id="edit-reel-title"
                  type="text"
                  placeholder="Enter Reel title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <span className="block font-semibold text-slate-700 mb-1.5">Thumbnail</span>
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center cursor-pointer hover:border-[#124BFF] hover:bg-blue-50/40 transition-colors">
                  {uploadingThumb ? (
                    <Loader2 size={20} className="animate-spin text-[#124BFF]" />
                  ) : (
                    <ImagePlus size={20} className="text-slate-500" />
                  )}
                  <span className="mt-2 font-semibold text-slate-800">
                    {uploadingThumb ? "Uploading preview image…" : "Upload preview image"}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-500">JPG, PNG or WebP (max 5 MB)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleThumbnailUpload(e.target.files?.[0] || null)}
                  />
                </label>
                {editThumbnailUrl && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={editThumbnailUrl} alt="Reel thumbnail preview" className="h-10 w-8 rounded object-cover shrink-0 border border-slate-200" />
                      <span className="truncate text-[11px] text-slate-600">{editThumbnailUrl}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditThumbnailUrl("")}
                      className="text-[11px] font-semibold text-rose-600 hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div>
                <span className="block font-semibold text-slate-700 mb-1.5">
                  Authorized Video File <span className="font-normal text-slate-400">(optional fallback preview)</span>
                </span>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 cursor-pointer hover:border-[#124BFF]">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    {uploadingVideo ? <Loader2 size={15} className="animate-spin text-[#124BFF]" /> : <Video size={15} className="text-slate-500" />}
                    {uploadingVideo ? "Uploading video…" : editVideoUrl ? "Replace MP4 / WebM video" : "Upload MP4 / WebM video"}
                  </span>
                  <span className="text-[11px] text-slate-500">Max 100 MB</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="sr-only"
                    onChange={(e) => handleVideoUpload(e.target.files?.[0] || null)}
                  />
                </label>
                {editVideoUrl && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="truncate">Saved video: {editVideoUrl}</span>
                    <button
                      type="button"
                      onClick={() => setEditVideoUrl("")}
                      className="font-semibold text-rose-600 hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div>
                <span className="block font-semibold text-slate-700 mb-2">Website placements</span>
                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPlacements.includes("HOMEPAGE")}
                      onChange={() => toggleEditPlacement("HOMEPAGE")}
                      className="h-4 w-4 rounded border-slate-300 text-[#124BFF]"
                    />
                    <span>Homepage</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPlacements.includes("DIGITAL_MARKETING")}
                      onChange={() => toggleEditPlacement("DIGITAL_MARKETING")}
                      className="h-4 w-4 rounded border-slate-300 text-[#124BFF]"
                    />
                    <span>Digital Marketing</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
                <div>
                  <p className="font-semibold text-slate-900">Published</p>
                  <p className="text-[11px] text-slate-500">Visible on assigned public pages</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={editEnabled}
                  aria-label="Published"
                  onClick={() => setEditEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    editEnabled ? "bg-[#124BFF]" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                      editEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-[11px] text-slate-600">
                Media preview status:{" "}
                <strong className="text-slate-800">
                  {editVideoUrl
                    ? "In-page authorized video + Instagram link"
                    : editThumbnailUrl
                    ? "Custom thumbnail + lazy Instagram embed"
                    : "Branded Cenexa preview + lazy Instagram embed"}
                </strong>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingReel(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingThumb || uploadingVideo}
                  className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminModulePage>
  );
}
