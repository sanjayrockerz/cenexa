"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useCallback, useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { NumericInput } from "@/components/ui/numeric-input";
import { VideoTestimonialPlayer } from "@/components/video-testimonial-player";
import { normalizeVideoUrl } from "@/lib/utils/video-source";
import { VideoTestimonialEntity, WebsiteContentStatus } from "@/types/admin";
import {
  getVideoTestimonials,
  createVideoTestimonial,
  updateVideoTestimonial,
  deleteVideoTestimonial,
} from "@/lib/data/website-content";
import {
  Plus,
  Play,
  Edit2,
  Trash2,
  CheckCircle2,
  Info,
  Search,
  Eye,
  EyeOff,
  Clock,
  Database,
  Upload,
  Copy,
  Loader2,
} from "lucide-react";

export default function WebsiteTestimonialsPage() {
  const [videos, setVideos] = useState<VideoTestimonialEntity[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<WebsiteContentStatus | "ALL">("ALL");
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Video Player Preview Modal
  const [previewVideo, setPreviewVideo] = useState<VideoTestimonialEntity | null>(null);

  // SQL Schema & Query Modal State
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // File Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editingVideo, setEditingVideo] = useState<VideoTestimonialEntity | null>(null);
  const [formData, setFormData] = useState({
    customerName: "",
    companyName: "",
    videoTitle: "",
    description: "",
    videoUrl: "",
    thumbnailUrl: "",
    videoDurationSeconds: 120,
    displayOrder: 1,
    status: "PUBLISHED" as WebsiteContentStatus,
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    const body = new FormData();
    body.append("file", file);

    try {
      const res = await fetch("/api/admin/upload-video", {
        method: "POST",
        body,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to upload video");
      }
      setFormData((prev) => ({
        ...prev,
        videoUrl: data.videoUrl,
      }));
      setNotice(`Video "${file.name}" uploaded successfully!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error uploading video";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await getVideoTestimonials({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setVideos(list);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load video testimonials.");
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenAdd = () => {
    setSaveError(null);
    setEditingVideo(null);
    setFormData({
      customerName: "",
      companyName: "",
      videoTitle: "",
      description: "",
      videoUrl: "",
      thumbnailUrl: "",
      videoDurationSeconds: 120,
      displayOrder: videos.length + 1,
      status: "PUBLISHED",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (v: VideoTestimonialEntity) => {
    setSaveError(null);
    setEditingVideo(v);
    setFormData({
      customerName: v.customerName,
      companyName: v.companyName || "",
      videoTitle: v.videoTitle,
      description: v.description || "",
      videoUrl: v.videoUrl,
      thumbnailUrl: v.thumbnailUrl || "",
      videoDurationSeconds: v.videoDurationSeconds || 120,
      displayOrder: v.displayOrder,
      status: v.status,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploading || !formData.customerName.trim() || !formData.videoTitle.trim() || !formData.videoUrl.trim()) return;
    setIsSaving(true);
    setSaveError(null);

    try {
    const videoUrl = normalizeVideoUrl(formData.videoUrl);
    if (editingVideo) {
      await updateVideoTestimonial(editingVideo.id, {
        customerName: formData.customerName,
        companyName: formData.companyName || undefined,
        videoTitle: formData.videoTitle,
        description: formData.description || undefined,
        videoUrl,
        thumbnailUrl: formData.thumbnailUrl || undefined,
        videoDurationSeconds: Number(formData.videoDurationSeconds),
        displayOrder: Number(formData.displayOrder),
        status: formData.status,
      });
      setNotice(`Updated testimonial "${formData.videoTitle}".`);
    } else {
      await createVideoTestimonial({
        customerName: formData.customerName,
        companyName: formData.companyName || undefined,
        videoTitle: formData.videoTitle,
        description: formData.description || undefined,
        videoUrl,
        thumbnailUrl: formData.thumbnailUrl || undefined,
        videoDurationSeconds: Number(formData.videoDurationSeconds),
        displayOrder: Number(formData.displayOrder),
        status: formData.status,
      });
      setNotice(`Created video testimonial "${formData.videoTitle}".`);
    }

    setIsModalOpen(false);
    await loadData().catch(() => setNotice("Testimonial saved. Refresh the page to reload the list."));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save the testimonial.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (v: VideoTestimonialEntity) => {
    const nextStatus: WebsiteContentStatus = v.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    await updateVideoTestimonial(v.id, { status: nextStatus });
    setNotice(`Testimonial "${v.videoTitle}" changed to ${nextStatus}.`);
    await loadData();
  };

  const handleDelete = async (v: VideoTestimonialEntity) => {
    if (confirm(`Are you sure you want to delete "${v.videoTitle}"?`)) {
      await deleteVideoTestimonial(v.id);
      setNotice(`Deleted testimonial "${v.videoTitle}".`);
      await loadData();
    }
  };

  const publishedCount = videos.filter((v) => v.status === "PUBLISHED").length;
  const draftCount = videos.filter((v) => v.status === "DRAFT").length;
  const totalSeconds = videos.reduce((acc, v) => acc + (v.videoDurationSeconds || 0), 0);
  const totalMinutes = Math.round(totalSeconds / 60);

  return (
    <AdminModulePage
      title="Video Testimonials curation"
      description="Manage genuine client video testimonials and recorded case study walk-throughs."
      badge="WEBSITE / TESTIMONIALS"
      stats={[
        { label: "Published on Site", value: String(publishedCount), change: "Active on homepage" },
        { label: "Drafts / Review", value: String(draftCount) },
        { label: "Total Footage", value: `${totalMinutes} mins` },
        { label: "Total Videos", value: String(videos.length) },
      ]}
    >
      <div className="space-y-6">
        {/* Editorial Notice */}
        <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-3 text-sky-900 text-xs">
          <Info size={18} className="text-sky-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-sky-950">Verified Video Testimonials</p>
            <p className="text-sky-800 leading-relaxed">
              Video testimonials show actual client interviews and case study outcomes. Supported formats include
              embeddable URLs (e.g., YouTube nocookie, Vimeo, or CDN MP4). Autoplay with sound is prohibited to respect
              visitor audio preferences and accessible web standards.
            </p>
          </div>
        </div>

        {/* Action Notice */}
        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{notice}</span>
            </div>
            <button
              onClick={() => setNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search title, customer, company..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(["ALL", "PUBLISHED", "DRAFT", "HIDDEN"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    statusFilter === s
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setIsSqlModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Database size={14} className="text-blue-600" />
              <span>SQL Queries &amp; Schema</span>
            </button>
            <button
              onClick={handleOpenAdd}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus size={15} />
              <span>Add Video Testimonial</span>
            </button>
          </div>
        </div>

        {/* Video Cards Grid */}
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span>Video testimonials could not be loaded: {loadError}</span>
            <button type="button" onClick={() => void loadData()} className="shrink-0 rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200">Retry</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {isLoading ? (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500" role="status">Loading video testimonials…</div>
          ) : loadError ? null : videos.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
              No video testimonials found matching the current filters.
            </div>
          ) : (
            videos.map((v) => (
              <div
                key={v.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Thumbnail / Player Preview Strip */}
                  <div
                    onClick={() => setPreviewVideo(v)}
                    className="relative h-44 bg-slate-900 flex items-center justify-center cursor-pointer group overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent z-10" />
                    <div className="z-20 w-12 h-12 rounded-full bg-white/20 backdrop-blur-md group-hover:bg-blue-600 text-white flex items-center justify-center transition-all transform group-hover:scale-110 shadow-lg">
                      <Play size={20} className="fill-current ml-0.5" />
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between text-white text-[11px]">
                      <span className="font-semibold drop-shadow">{v.customerName}</span>
                      {v.videoDurationSeconds && (
                        <span className="flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded text-[10px]">
                          <Clock size={10} />
                          {Math.floor(v.videoDurationSeconds / 60)}:
                          {String(v.videoDurationSeconds % 60).padStart(2, "0")}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm leading-snug">{v.videoTitle}</h4>
                    </div>
                    {v.companyName && (
                      <p className="text-xs text-slate-500 font-medium">{v.companyName}</p>
                    )}
                    {v.description && (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {v.description}
                      </p>
                    )}
                    <p className="text-[11px] text-blue-600 truncate font-mono bg-blue-50/50 p-1.5 rounded border border-blue-100/50">
                      {v.videoUrl}
                    </p>
                  </div>
                </div>

                {/* Footer Strip */}
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Order #{v.displayOrder}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        v.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : v.status === "DRAFT"
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleStatus(v)}
                      title={v.status === "PUBLISHED" ? "Unpublish to draft" : "Publish to website"}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors"
                    >
                      {v.status === "PUBLISHED" ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button
                      onClick={() => handleOpenEdit(v)}
                      title="Edit testimonial"
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(v)}
                      title="Delete testimonial"
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Video Player Preview Modal */}
        {previewVideo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
            <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl w-full max-w-2xl overflow-hidden text-white">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm">{previewVideo.videoTitle}</h4>
                  <p className="text-xs text-slate-400">
                    {previewVideo.customerName} &bull; {previewVideo.companyName}
                  </p>
                </div>
                <button
                  onClick={() => setPreviewVideo(null)}
                  className="text-slate-400 hover:text-white font-bold px-2 py-1"
                >
                  ✕
                </button>
              </div>

              <div className="relative aspect-video bg-black flex items-center justify-center">
                <VideoTestimonialPlayer url={previewVideo.videoUrl} title={previewVideo.videoTitle} />
              </div>

              <div className="p-4 bg-slate-950/50 flex items-center justify-between text-xs text-slate-400">
                <span>Use the player controls to preview this video.</span>
                <button
                  onClick={() => setPreviewVideo(null)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-white font-medium"
                >
                  Close Player
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <AdminDialog open onClose={() => { if (!isSaving && !isUploading) setIsModalOpen(false); }} size="large" label={editingVideo ? "Edit video testimonial" : "Add video testimonial"}>
              <div className="admin-dialog__header">
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingVideo ? "Edit Video Testimonial" : "Add Video Testimonial"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving || isUploading}
                  aria-label="Close testimonial form"
                  className="text-slate-400 hover:text-slate-600 font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSave} className="admin-dialog__form">
                <div className="admin-dialog__body space-y-4 text-xs">
                {saveError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{saveError}</p>}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Karthik Raja"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company / Organization</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Apex Healthcare"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Video Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.videoTitle}
                    onChange={(e) => setFormData({ ...formData, videoTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. How Apex Automated Patient Inquiries and Billing"
                  />
                </div>

                {/* Video File Uploader */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <label className="block font-semibold text-slate-800">
                    Upload Video File (MP4, WebM, MOV)
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Upload MP4, WebM or MOV to Cenexa storage (up to 100MB), or paste a YouTube/Vimeo link below.
                  </p>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-blue-200 hover:border-blue-400 bg-white rounded-lg p-3.5 cursor-pointer transition-colors">
                    <Upload size={18} className="text-blue-500 mb-1" />
                    <span className="text-[11px] font-semibold text-blue-600">
                      {isUploading ? "Uploading video to storage..." : "Click to select or drag video file here"}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={(event) => {
                        void handleFileUpload(event);
                        event.currentTarget.value = "";
                      }}
                      disabled={isUploading}
                      className="hidden"
                    />
                  </label>
                  {isUploading && (
                    <div className="flex items-center gap-2 text-xs text-blue-600 font-medium">
                      <Loader2 size={13} className="animate-spin" />
                      <span>Processing and uploading video to storage bucket...</span>
                    </div>
                  )}
                  {uploadError && (
                    <div className="text-[11px] text-red-600 font-semibold">{uploadError}</div>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Video Embed or Stream URL *</label>
                  <input
                    type="url"
                    required
                    value={formData.videoUrl}
                    onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="YouTube, Vimeo or uploaded storage URL"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">You can paste a regular YouTube watch link, youtu.be link, Shorts URL, or Vimeo link. It will be converted to an embeddable player automatically.</p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description / Key Results</label>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Summary of services delivered and customer impact..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Duration (Seconds)</label>
                    <NumericInput
                      value={formData.videoDurationSeconds}
                      integerOnly
                      onValueChange={(value) => setFormData({ ...formData, videoDurationSeconds: value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min={0}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Display Order</label>
                    <NumericInput
                      value={formData.displayOrder}
                      integerOnly
                      onValueChange={(value) => setFormData({ ...formData, displayOrder: value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min={1}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Publication Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as WebsiteContentStatus })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PUBLISHED">Published (Visible on Website)</option>
                    <option value="DRAFT">Draft (Admin Only)</option>
                    <option value="HIDDEN">Hidden</option>
                  </select>
                </div>

                </div>
                <div className="admin-dialog__footer">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSaving || isUploading}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || isUploading}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                  >
                    {isSaving ? "Saving..." : editingVideo ? "Save Changes" : "Create Testimonial"}
                  </button>
                </div>
              </form>
          </AdminDialog>
        )}
        {/* SQL Queries & Migration Modal */}
        {isSqlModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl p-6 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Database size={18} className="text-blue-600" />
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Video Testimonials — SQL Schema &amp; Storage Queries
                  </h3>
                </div>
                <button
                  onClick={() => setIsSqlModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1"
                >
                  ✕
                </button>
              </div>

              <div className="py-4 space-y-4 overflow-y-auto flex-1 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Below are the exact SQL commands to create the <code>video_testimonials</code> table, configure the <code>testimonials</code> storage bucket, and set up Row Level Security (RLS) in Supabase or PostgreSQL.
                </p>

                <div className="relative bg-slate-900 text-slate-200 rounded-xl p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`-- 1. Create Table
CREATE TABLE IF NOT EXISTS public.video_testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    company_name TEXT,
    video_title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    video_duration_seconds INTEGER DEFAULT 120,
    display_order INTEGER DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Storage Bucket for Video Uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('testimonials', 'testimonials', true, 104857600, ARRAY['video/mp4', 'video/webm', 'video/quicktime'])
ON CONFLICT (id) DO UPDATE SET public = true;

-- 3. RLS Policies
ALTER TABLE public.video_testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public website can view published testimonials"
    ON public.video_testimonials FOR SELECT USING (status = 'PUBLISHED');
CREATE POLICY "Authenticated admins have full access"
    ON public.video_testimonials FOR ALL TO authenticated USING (true) WITH CHECK (true);`);
                      setSqlCopied(true);
                      setTimeout(() => setSqlCopied(false), 2000);
                    }}
                    className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-sans font-bold"
                  >
                    <Copy size={12} />
                    <span>{sqlCopied ? "Copied!" : "Copy SQL"}</span>
                  </button>

                  <pre className="whitespace-pre">{`-- 1. Create Table
CREATE TABLE IF NOT EXISTS public.video_testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    company_name TEXT,
    video_title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    video_duration_seconds INTEGER DEFAULT 120,
    display_order INTEGER DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Storage Bucket for Video Uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('testimonials', 'testimonials', true, 104857600, ARRAY['video/mp4', 'video/webm', 'video/quicktime'])
ON CONFLICT (id) DO UPDATE SET public = true;

-- 3. RLS Policies
ALTER TABLE public.video_testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public website can view published testimonials"
    ON public.video_testimonials FOR SELECT USING (status = 'PUBLISHED');
CREATE POLICY "Authenticated admins have full access"
    ON public.video_testimonials FOR ALL TO authenticated USING (true) WITH CHECK (true);`}</pre>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsSqlModalOpen(false)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminModulePage>
  );
}
