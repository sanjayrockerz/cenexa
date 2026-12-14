"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useEffect, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import type { InstagramReelEntity } from "@/types/admin";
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
} from "lucide-react";

export default function WebsiteReelsAdminPage() {
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Preview Modal
  const [previewReel, setPreviewReel] = useState<InstagramReelEntity | null>(null);

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingReel, setEditingReel] = useState<InstagramReelEntity | null>(null);
  const [formUrl, setFormUrl] = useState<string>("");
  const [formTitle, setFormTitle] = useState<string>("");
  const [formEnabled, setFormEnabled] = useState<boolean>(true);

  const loadReels = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Unable to load Instagram Reels settings.");
      }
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

  const activeReels = reels
    .filter((r) => r.status !== "ARCHIVED")
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const archivedReels = reels
    .filter((r) => r.status === "ARCHIVED")
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const visibleCount = activeReels.filter(
    (r) => r.enabled && r.status === "PUBLISHED"
  ).length;

  const displayedReels = viewMode === "ACTIVE" ? activeReels : archivedReels;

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
      setNotice(
        next
          ? "Instagram Reels Showcase is now visible on the homepage."
          : "Instagram Reels Showcase has been hidden from the homepage."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error toggling section.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingReel(null);
    setFormUrl("");
    setFormTitle("");
    setFormEnabled(true);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (reel: InstagramReelEntity) => {
    setEditingReel(reel);
    setFormUrl(reel.reelUrl);
    setFormTitle(reel.title || "");
    setFormEnabled(reel.enabled);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);

    const parsed = parseInstagramReelUrl(formUrl);
    if (!parsed) {
      setErrorMsg(
        "Please enter a valid Instagram Reel URL (e.g. https://www.instagram.com/reel/De_seSvz016/)."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: editingReel ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingReel
            ? {
                id: editingReel.id,
                reelUrl: parsed.canonicalUrl,
                title: formTitle.trim(),
                enabled: formEnabled,
              }
            : {
                reelUrl: parsed.canonicalUrl,
                title: formTitle.trim() || undefined,
                enabled: formEnabled,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save reel.");
      setReels(data.store.reels);
      setSectionVisible(data.store.sectionVisible);
      setIsModalOpen(false);
      setNotice(
        editingReel
          ? "Instagram Reel updated and saved."
          : "New Instagram Reel added to showcase."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReelEnabled = async (reel: InstagramReelEntity) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reel.id, enabled: !reel.enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update reel.");
      setReels(data.store.reels);
      setNotice(
        !reel.enabled
          ? `"${reel.title || reel.shortcode}" enabled on homepage.`
          : `"${reel.title || reel.shortcode}" disabled on homepage.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (reel: InstagramReelEntity) => {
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
      setNotice(
        nextStatus === "ARCHIVED"
          ? "Reel moved to archive."
          : "Reel restored to active showcase."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update reel.");
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeReels.length) return;

    const reordered = [...activeReels];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const orderedIds = [
      ...reordered.map((r) => r.id),
      ...archivedReels.map((r) => r.id),
    ];

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/website/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reorder reels.");
      setReels(data.store.reels);
      setNotice("Display order updated and saved.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reorder.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModulePage
      title="Instagram Reels Showcase"
      description="Manage the vertical 9:16 Instagram Reels player section displayed on the public homepage."
      badge="WEBSITE CONTENT / REELS"
    >
      {/* Feedback Banners */}
      {notice && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle size={15} className="text-rose-600 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-700 hover:text-rose-900"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Control Bar: Section Toggle + Status Summary + Add Button */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#175cff] flex items-center justify-center shrink-0">
            <Film size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-extrabold text-[#0B1F40]">
                Homepage Reels Section
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  sectionVisible
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {sectionVisible ? "Enabled" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              <strong className="text-slate-700">
                {sectionVisible ? visibleCount : 0} of {activeReels.length} reels
              </strong>{" "}
              currently visible on homepage
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={handleToggleSection}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              sectionVisible
                ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {sectionVisible ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>
              {sectionVisible ? "Disable Section" : "Enable Section"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#175cff] hover:bg-[#073fd4] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Instagram Reel</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs: Active vs Archived */}
      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setViewMode("ACTIVE")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            viewMode === "ACTIVE"
              ? "bg-[#0B1F40] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          Active Reels ({activeReels.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode("ARCHIVED")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            viewMode === "ARCHIVED"
              ? "bg-[#0B1F40] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          Archived ({archivedReels.length})
        </button>
      </div>

      {/* Reels List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
          <Loader2 size={16} className="animate-spin" />
          <span>Loading Instagram Reels...</span>
        </div>
      ) : displayedReels.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
          {viewMode === "ACTIVE"
            ? "No active Instagram Reels configured. Click 'Add Instagram Reel' to add one."
            : "No archived Instagram Reels."}
        </div>
      ) : (
        <div className="space-y-3">
          {displayedReels.map((reel, index) => (
            <div
              key={reel.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  #{reel.displayOrder}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0B1F40]">
                      {reel.title || `Instagram Reel (${reel.shortcode})`}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        reel.status === "ARCHIVED"
                          ? "bg-slate-100 text-slate-500"
                          : reel.enabled
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {reel.status === "ARCHIVED"
                        ? "Archived"
                        : reel.enabled
                        ? "Visible"
                        : "Hidden"}
                    </span>
                  </div>
                  <a
                    href={reel.reelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#175cff] hover:underline mt-1 break-all"
                  >
                    <span>{reel.reelUrl}</span>
                    <ExternalLink size={11} className="shrink-0" />
                  </a>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {viewMode === "ACTIVE" && (
                  <>
                    <button
                      type="button"
                      disabled={saving || index === 0}
                      onClick={() => handleMove(index, -1)}
                      title="Move up"
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={saving || index === displayedReels.length - 1}
                      onClick={() => handleMove(index, 1)}
                      title="Move down"
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleReelEnabled(reel)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        reel.enabled
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {reel.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
                      <span>{reel.enabled ? "Enabled" : "Disabled"}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewReel(reel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  <Play size={13} />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEdit(reel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  <Edit2 size={13} />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleArchiveToggle(reel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  {reel.status === "ARCHIVED" ? (
                    <>
                      <RotateCcw size={13} />
                      <span>Restore</span>
                    </>
                  ) : (
                    <>
                      <Archive size={13} />
                      <span>Archive</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Reel Modal */}
      {isModalOpen && (
        <AdminDialog open onClose={() => { if (!saving) setIsModalOpen(false); }} size="medium" label={editingReel ? "Edit Instagram reel" : "Add Instagram reel"}>
            <div className="admin-dialog__header">
              <h3 className="text-base font-extrabold text-[#0B1F40]">
                {editingReel ? "Edit Instagram Reel" : "Add Instagram Reel"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={saving}
                aria-label="Close reel form"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-4">
              {errorMsg && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{errorMsg}</p>}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Instagram Reel URL *
                </label>
                <input
                  type="url"
                  required
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/De_seSvz016/"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#175cff]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Tracking query parameters are automatically removed.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Optional Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Digital Experience Showcase"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#175cff]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formEnabled}
                  onChange={(e) => setFormEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#175cff]"
                />
                <span>Enable on homepage immediately</span>
              </label>

              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#175cff] hover:bg-[#073fd4] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingReel ? "Save Changes" : "Add Reel"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}

      {/* Live 9:16 Preview Modal */}
      {previewReel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-[#0B1F40] truncate">
                  {previewReel.title || previewReel.shortcode}
                </h4>
                <p className="text-[11px] text-slate-400 truncate">{previewReel.reelUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReel(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <div className="relative aspect-[9/16] w-full bg-black">
              <iframe
                src={`https://www.instagram.com/reel/${previewReel.shortcode}/embed/`}
                title={previewReel.title || "Instagram Reel Preview"}
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
