"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { ReviewImageManager } from "@/components/admin/review-image-manager";
import { NumericInput } from "@/components/ui/numeric-input";
import { WebsiteReviewEntity, WebsiteContentStatus } from "@/types/admin";
import {
  getWebsiteReviews,
  createWebsiteReview,
  updateWebsiteReview,
  deleteWebsiteReview,
} from "@/lib/data/website-content";
import {
  Star,
  Plus,
  ExternalLink,
  Edit2,
  Trash2,
  CheckCircle2,
  Info,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";

export default function WebsiteReviewsPage() {
  const [reviews, setReviews] = useState<WebsiteReviewEntity[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<WebsiteContentStatus | "ALL">("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editingReview, setEditingReview] = useState<WebsiteReviewEntity | null>(null);
  const [formData, setFormData] = useState({
    customerName: "",
    companyName: "",
    reviewText: "",
    rating: 5,
    source: "GOOGLE" as "GOOGLE" | "DIRECT" | "OTHER",
    originalReviewUrl: "",
    displayOrder: 1,
    status: "PUBLISHED" as WebsiteContentStatus,
  });

  const loadData = async () => {
    const list = await getWebsiteReviews({
      status: statusFilter,
      search: search.trim() || undefined,
    });
    setReviews(list);
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter]);

  const handleOpenAdd = () => {
    setSaveError(null);
    setEditingReview(null);
    setFormData({
      customerName: "",
      companyName: "",
      reviewText: "",
      rating: 5,
      source: "GOOGLE",
      originalReviewUrl: "",
      displayOrder: reviews.length + 1,
      status: "PUBLISHED",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rev: WebsiteReviewEntity) => {
    setSaveError(null);
    setEditingReview(rev);
    setFormData({
      customerName: rev.customerName,
      companyName: rev.companyName || "",
      reviewText: rev.reviewText,
      rating: rev.rating,
      source: rev.source,
      originalReviewUrl: rev.originalReviewUrl || "",
      displayOrder: rev.displayOrder,
      status: rev.status,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !formData.customerName.trim() || !formData.reviewText.trim()) return;
    setIsSaving(true);
    setSaveError(null);

    try {
    if (editingReview) {
      await updateWebsiteReview(editingReview.id, {
        customerName: formData.customerName,
        companyName: formData.companyName || undefined,
        reviewText: formData.reviewText,
        rating: formData.rating,
        source: formData.source,
        originalReviewUrl: formData.originalReviewUrl || undefined,
        displayOrder: Number(formData.displayOrder),
        status: formData.status,
      });
      setNotice(`Updated review from "${formData.customerName}".`);
    } else {
      await createWebsiteReview({
        customerName: formData.customerName,
        companyName: formData.companyName || undefined,
        reviewText: formData.reviewText,
        rating: formData.rating,
        source: formData.source,
        originalReviewUrl: formData.originalReviewUrl || undefined,
        displayOrder: Number(formData.displayOrder),
        status: formData.status,
      });
      setNotice(`Added new review from "${formData.customerName}".`);
    }

    setIsModalOpen(false);
    await loadData().catch(() => setNotice("Review saved. Refresh the page to reload the list."));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save the review.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (rev: WebsiteReviewEntity) => {
    const nextStatus: WebsiteContentStatus = rev.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    await updateWebsiteReview(rev.id, { status: nextStatus });
    setNotice(`Review by "${rev.customerName}" changed to ${nextStatus}.`);
    loadData();
  };

  const handleDelete = async (rev: WebsiteReviewEntity) => {
    if (confirm(`Are you sure you want to delete the review by "${rev.customerName}"?`)) {
      await deleteWebsiteReview(rev.id);
      setNotice(`Deleted review by "${rev.customerName}".`);
      loadData();
    }
  };

  const publishedCount = reviews.filter((r) => r.status === "PUBLISHED").length;
  const draftCount = reviews.filter((r) => r.status === "DRAFT").length;

  return (
    <AdminModulePage
      title="Google Reviews management"
      description="Manage the single public review image and retain historical review records."
      badge="WEBSITE / REVIEWS"
      stats={[
        { label: "Published records", value: String(publishedCount) },
        { label: "Drafts / Pending", value: String(draftCount) },
        { label: "Total Reviews", value: String(reviews.length) },
      ]}
    >
      <div className="space-y-6">
        <ReviewImageManager />
        {/* Editorial Notice */}
        <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-3 text-sky-900 text-xs">
          <Info size={18} className="text-sky-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-sky-950">Genuine Client Reviews Curation</p>
            <p className="text-sky-800 leading-relaxed">
              Historical review records remain available here. The public website displays only the single image and links configured above.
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
                placeholder="Search reviewer, company, text..."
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
          <button
            onClick={handleOpenAdd}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus size={15} />
            <span>Add Google Review</span>
          </button>
        </div>

        {/* Reviews List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
              No reviews found matching the current filters.
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{rev.customerName}</h4>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                          {rev.source}
                        </span>
                      </div>
                      {rev.companyName && (
                        <p className="text-xs text-slate-500 font-medium">{rev.companyName}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={13}
                          className={i < rev.rating ? "text-amber-400 fill-amber-400" : "text-slate-200"}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 italic leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                    &ldquo;{rev.reviewText}&rdquo;
                  </p>

                  {rev.originalReviewUrl && (
                    <a
                      href={rev.originalReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-2 font-medium"
                    >
                      <ExternalLink size={11} />
                      <span>Original Google review link</span>
                    </a>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Order #{rev.displayOrder}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        rev.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : rev.status === "DRAFT"
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {rev.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleStatus(rev)}
                      title={rev.status === "PUBLISHED" ? "Unpublish to draft" : "Publish to website"}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      {rev.status === "PUBLISHED" ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button
                      onClick={() => handleOpenEdit(rev)}
                      title="Edit review"
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(rev)}
                      title="Delete review"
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

        {/* Live Public Preview Card */}
        <div className="p-6 bg-slate-900 text-white rounded-2xl shadow-lg border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                HOMEPAGE LIVE CAROUSEL PREVIEW
              </p>
              <h3 className="text-base font-bold text-white">What our clients say</h3>
            </div>
            <span className="text-xs text-slate-400">
              Only status: &quot;PUBLISHED&quot; reviews appear here
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {reviews
              .filter((r) => r.status === "PUBLISHED")
              .slice(0, 3)
              .map((r) => (
                <div
                  key={r.id}
                  className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} size={12} className="text-amber-400 fill-amber-400" />
                      ))}
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">&ldquo;{r.reviewText}&rdquo;</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-700">
                    <p className="text-xs font-semibold text-white">{r.customerName}</p>
                    {r.companyName && <p className="text-[11px] text-slate-400">{r.companyName}</p>}
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <AdminDialog open onClose={() => { if (!isSaving) setIsModalOpen(false); }} size="large" label={editingReview ? "Edit review record" : "Add review record"}>
              <div className="admin-dialog__header">
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingReview ? "Edit Review Record" : "Add Review Record"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  aria-label="Close review form"
                  className="text-slate-400 hover:text-slate-600 font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSave} className="admin-dialog__form">
                <div className="admin-dialog__body space-y-4 text-xs">
                {saveError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{saveError}</p>}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer / Reviewer Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Arun Kumar"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company / Branch Name</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. AeroLogistics Singapore"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Rating (1 to 5 Stars)</label>
                    <select
                      value={formData.rating}
                      onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={5}>5 Stars (Exceptional)</option>
                      <option value={4}>4 Stars (Very Good)</option>
                      <option value={3}>3 Stars (Average)</option>
                      <option value={2}>2 Stars (Below Average)</option>
                      <option value={1}>1 Star (Poor)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Source</label>
                    <select
                      value={formData.source}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          source: e.target.value as "GOOGLE" | "DIRECT" | "OTHER",
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="GOOGLE">Google Review</option>
                      <option value="DIRECT">Direct Client Feedback</option>
                      <option value="OTHER">Other Platform</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Original Google Review URL</label>
                  <input
                    type="url"
                    value={formData.originalReviewUrl}
                    onChange={(e) => setFormData({ ...formData, originalReviewUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="https://maps.google.com/..."
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Review Text *</label>
                  <textarea
                    required
                    rows={4}
                    value={formData.reviewText}
                    onChange={(e) => setFormData({ ...formData, reviewText: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter the authentic testimonial or Google review text..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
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
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Publication Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value as WebsiteContentStatus })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="PUBLISHED">Published</option>
                      <option value="DRAFT">Draft (Admin Only)</option>
                      <option value="HIDDEN">Hidden</option>
                    </select>
                  </div>
                </div>

                </div>
                <div className="admin-dialog__footer">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSaving}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                  >
                    {isSaving ? "Saving..." : editingReview ? "Save Changes" : "Create Review"}
                  </button>
                </div>
              </form>
          </AdminDialog>
        )}
      </div>
    </AdminModulePage>
  );
}
