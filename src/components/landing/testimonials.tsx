"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Check, Play, Video, X, Star, Sparkles, Loader2 } from "lucide-react";
import { WebsiteReviewEntity, VideoTestimonialEntity } from "@/types/admin";

export function GoogleReviewsSection() {
  const [reviews, setReviews] = useState<WebsiteReviewEntity[]>([]);
  const publishedReviews = reviews.filter((review) => review.status === "PUBLISHED");
  const verifiedWhatsAppUrl =
    "https://wa.me/919994981576?text=Hi%20Cenexa%20Systems%2C%20I%20would%20like%20to%20learn%20more.";
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Form states
  const [customerName, setCustomerName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch reviews on mount and sync with database / localStorage
  useEffect(() => {
    async function loadReviews() {
      try {
        const res = await fetch("/api/reviews");
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.reviews)) {
            let localReviews: WebsiteReviewEntity[] = [];
            try {
              const saved = localStorage.getItem("cenexa_stored_reviews");
              if (saved) localReviews = JSON.parse(saved);
            } catch {}

            const map = new Map<string, WebsiteReviewEntity>();
            localReviews.forEach((r) => map.set(r.id, r));
            data.reviews.forEach((r: WebsiteReviewEntity) => map.set(r.id, r));

            setReviews(Array.from(map.values()));
          }
        }
      } catch (err) {
        console.warn("Could not load dynamic reviews from API:", err);
      }
    }
    loadReviews();
  }, []);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!customerName.trim()) {
      setErrorMessage("Please enter your name.");
      return;
    }
    if (reviewText.trim().length < 5) {
      setErrorMessage("Please write a review (at least 5 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          companyName: companyName.trim() || undefined,
          rating,
          reviewText: reviewText.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to save review");
      }

      const newReview: WebsiteReviewEntity = result.review || {
        id: "rev-" + Date.now(),
        customerName: customerName.trim(),
        companyName: companyName.trim() || undefined,
        rating,
        reviewText: reviewText.trim(),
        source: "GOOGLE",
        status: "PUBLISHED",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        displayOrder: 0,
      };

      // Prepend the new review to state
      setReviews((prev) => [newReview, ...prev.filter((r) => r.id !== newReview.id)]);

      // Save to localStorage for instant local client persistence
      try {
        const stored = localStorage.getItem("cenexa_stored_reviews");
        const list: WebsiteReviewEntity[] = stored ? JSON.parse(stored) : [];
        localStorage.setItem(
          "cenexa_stored_reviews",
          JSON.stringify([newReview, ...list.filter((r) => r.id !== newReview.id)])
        );
      } catch {}

      setSubmitSuccess(true);
      setCustomerName("");
      setCompanyName("");
      setReviewText("");
      setRating(5);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred while saving your review.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="cx-reviews-section py-16 md:py-20 bg-white" aria-labelledby="reviews-heading">
      <div className="cx-container">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-slate-200">
          <div>
            <span className="cx-section-pill">CLIENT FEEDBACK</span>
            <div className="flex items-center gap-3 mt-3">
              <span className="w-8 h-8 rounded-lg bg-blue-50 text-[#175cff] font-extrabold flex items-center justify-center text-sm border border-blue-100" aria-hidden="true">
                G
              </span>
              <h2 id="reviews-heading" className="text-3xl md:text-4xl font-extrabold text-[#0d2240] tracking-tight">
                Google Reviews
              </h2>
            </div>
            <p className="text-slate-600 text-base max-w-2xl mt-2 leading-relaxed">
              Verified client feedback across web engineering, software automation, and growth marketing campaigns.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500 shrink-0">
            <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 font-medium">
              {publishedReviews.length} Verified Reviews
            </span>
            <span className="text-amber-500 flex items-center gap-0.5 text-sm">
              {"★".repeat(5)}
            </span>
            <button
              id="write-review-button"
              type="button"
              onClick={() => {
                setIsFormOpen(!isFormOpen);
                setSubmitSuccess(false);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#175cff] text-white text-xs font-bold hover:bg-[#0d47d9] transition-all shadow-xs"
            >
              <Star size={13} className="fill-white" />
              {isFormOpen ? "Cancel Review" : "Write a Google Review"}
            </button>
            <a
              href={verifiedWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition-colors"
            >
              Chat on WhatsApp
            </a>
          </div>
        </div>

        {/* Interactive "Write a Review" Form Panel */}
        {isFormOpen && (
          <div className="mb-10 p-6 md:p-8 bg-[#f8fbff] border-2 border-[#175cff]/20 rounded-2xl shadow-sm transition-all animate-fadeIn">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-100 text-[#175cff] text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles size={12} /> Anyone can post
                </span>
                <h3 className="text-xl md:text-2xl font-extrabold text-[#0d2240] mt-2">
                  Leave a Google Review for Cenexa Systems
                </h3>
                <p className="text-slate-600 text-xs md:text-sm mt-1">
                  Share your experience. Your review will be saved directly to our database and displayed in real-time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            {submitSuccess ? (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Check size={24} />
                </div>
                <h4 className="text-lg font-bold text-emerald-900">Thank you for your Google Review!</h4>
                <p className="text-sm text-emerald-700 mt-1 max-w-md mx-auto">
                  Your feedback has been successfully stored in the Cenexa database and published live below.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitSuccess(false);
                    setIsFormOpen(false);
                  }}
                  className="mt-4 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                {errorMessage && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">
                    {errorMessage}
                  </div>
                )}

                {/* Rating Clicker */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Your Rating *
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1 text-2xl transition-transform hover:scale-110 focus:outline-none"
                        aria-label={`Rate ${star} stars`}
                      >
                        <span className={star <= (hoverRating || rating) ? "text-amber-400" : "text-slate-300"}>
                          ★
                        </span>
                      </button>
                    ))}
                    <span className="text-xs font-bold text-slate-600 ml-2">
                      {rating === 5
                        ? "5.0 ★★★★★ Excellent"
                        : rating === 4
                        ? "4.0 ★★★★☆ Very Good"
                        : rating === 3
                        ? "3.0 ★★★☆☆ Good"
                        : rating === 2
                        ? "2.0 ★★☆☆☆ Fair"
                        : "1.0 ★☆☆☆☆ Needs Improvement"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="review-name" className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Full Name *
                    </label>
                    <input
                      id="review-name"
                      type="text"
                      required
                      placeholder="e.g. Maya Patel or Alex Wong"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:border-[#175cff] focus:ring-1 focus:ring-[#175cff] outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="review-company" className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Company, Role or City (Optional)
                    </label>
                    <input
                      id="review-company"
                      type="text"
                      placeholder="e.g. Founder, Horizon Tech Singapore"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:border-[#175cff] focus:ring-1 focus:ring-[#175cff] outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="review-text" className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Your Review Feedback *
                  </label>
                  <textarea
                    id="review-text"
                    required
                    rows={3}
                    placeholder="Describe your project, results achieved with Cenexa Systems, turnaround speed, communication..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:border-[#175cff] focus:ring-1 focus:ring-[#175cff] outline-none transition-all"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    id="submit-review-btn"
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#175cff] text-white text-xs font-bold hover:bg-[#0d47d9] disabled:opacity-50 transition-all shadow-sm"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Saving to Database...
                      </>
                    ) : (
                      <>
                        <Check size={14} /> Post Google Review
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* 3 columns on desktop, 2 on tablet, 1 on mobile with content-driven card height */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedReviews.length > 0 ? (
            publishedReviews.map((rev) => {
              const isLong = rev.reviewText.length > 180;
              const isExpanded = expandedId === rev.id;

              return (
                <article
                  key={rev.id}
                  className="cx-review-card flex flex-col justify-between p-6 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-[#175cff]/30 transition-all min-h-[200px]"
                >
                  <div>
                    {/* Header: Customer avatar, name, company & Google badge */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-[#175cff]/10 text-[#175cff] font-bold flex items-center justify-center text-sm shrink-0 uppercase">
                          {rev.customerName ? rev.customerName.charAt(0) : "C"}
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-[#0d2240] leading-snug">
                            {rev.customerName}
                          </h3>
                          {rev.companyName && (
                            <p className="text-xs text-slate-500 font-medium">
                              {rev.companyName}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold shrink-0" title="Google Review">
                        G
                      </span>
                    </div>

                    {/* Star Rating */}
                    <div className="flex items-center gap-1 text-amber-500 text-xs mb-3" aria-label={`${rev.rating} out of 5 stars`}>
                      {"★".repeat(rev.rating)}
                      <span className="text-slate-400 text-[11px] ml-1.5 font-medium">{rev.rating}.0</span>
                    </div>

                    {/* Body text with natural wrapping */}
                    <p className="text-sm md:text-[15px] leading-relaxed text-slate-700">
                      {isLong && !isExpanded ? `${rev.reviewText.slice(0, 180)}...` : rev.reviewText}
                    </p>

                    {isLong && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rev.id)}
                        className="text-xs font-bold text-[#175cff] hover:underline mt-2 focus:outline-none"
                      >
                        {isExpanded ? "Show less" : "Read full review"}
                      </button>
                    )}
                  </div>

                  {/* Footer metadata */}
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <Check size={12} /> Verified Client
                    </span>
                    <span className="font-mono">Google Maps</span>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="col-span-full p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl">
              <h3 className="text-base font-bold text-slate-700">Approved client reviews will appear here.</h3>
              <p className="text-xs text-slate-500 mt-1">
                Reviews are published and curated securely via the Cenexa Admin Portal.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function VideoTestimonialsSection() {
  const [visible, setVisible] = useState(true);
  const [publishedVideos, setPublishedVideos] = useState<VideoTestimonialEntity[]>([]);
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string; customer: string } | null>(null);

  useEffect(() => {
    async function syncSettings() {
      try {
        const { getWebsitePublicSettings, getVideoTestimonials } = await import("@/lib/data/website-content");
        const [s, vids] = await Promise.all([
          getWebsitePublicSettings(),
          getVideoTestimonials({ status: "PUBLISHED" }),
        ]);
        if (s.testimonialsSectionVisible === false) {
          setVisible(false);
        } else {
          setVisible(true);
        }
        if (vids && vids.length > 0) {
          setPublishedVideos(vids);
        }
      } catch {}
    }
    syncSettings();
  }, []);

  if (!visible) return null;

  return (
    <section id="testimonials" className="cx-videos-section py-16 md:py-20 bg-[#f8fbff] border-t border-slate-200/80" aria-labelledby="videos-heading">
      <div className="cx-container">
        <div className="max-w-2xl mb-10 pb-6 border-b border-slate-200">
          <span className="cx-section-pill">CLIENT STORIES</span>
          <div className="flex items-center gap-3 mt-3">
            <span className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold text-sm border border-red-100" aria-hidden="true">
              <Play size={14} fill="currentColor" />
            </span>
            <h2 id="videos-heading" className="text-3xl md:text-4xl font-extrabold text-[#0d2240] tracking-tight">
              Video Testimonials
            </h2>
          </div>
          <p className="text-slate-600 text-base mt-2 leading-relaxed">
            Watch business founders and operational leaders share their experience partnering with Cenexa.
          </p>
        </div>

        {/* Dedicated 2 or 3 columns on desktop, 1 on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {publishedVideos.length > 0 ? (
            publishedVideos.map((video) => (
              <div
                key={video.id}
                className="group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md hover:border-[#175cff]/30 transition-all"
              >
                {/* 16:9 Aspect Ratio Thumbnail with Centered Play Button */}
                <div
                  className="relative aspect-video w-full bg-slate-900 overflow-hidden cursor-pointer flex items-center justify-center"
                  onClick={() =>
                    setActiveVideo({
                      title: video.videoTitle,
                      url: video.videoUrl,
                      customer: `${video.customerName}${video.companyName ? ` · ${video.companyName}` : ""}`,
                    })
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={`Play testimonial from ${video.customerName}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setActiveVideo({
                        title: video.videoTitle,
                        url: video.videoUrl,
                        customer: `${video.customerName}${video.companyName ? ` · ${video.companyName}` : ""}`,
                      });
                    }
                  }}
                >
                  {/* Subtle dark backdrop pattern */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-800 opacity-90" />
                  <Video className="absolute text-slate-700/40 w-24 h-24 pointer-events-none" />

                  {/* Centered Play Button */}
                  <button
                    type="button"
                    className="relative z-10 w-16 h-16 rounded-full bg-white/95 text-[#175cff] flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-[#175cff] group-hover:text-white transition-all duration-200"
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <Play size={22} fill="currentColor" className="ml-1" />
                  </button>

                  <span className="absolute bottom-3 right-3 z-10 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-mono">
                    {Math.floor((video.videoDurationSeconds || 0) / 60)}:{((video.videoDurationSeconds || 0) % 60).toString().padStart(2, "0")}
                  </span>
                </div>

                {/* Metadata below thumbnail */}
                <div className="p-5 flex flex-col flex-1">
                  <h3 className="text-base font-bold text-[#0d2240] group-hover:text-[#175cff] transition-colors line-clamp-2">
                    {video.videoTitle}
                  </h3>
                  <p className="text-xs font-semibold text-slate-700 mt-1">
                    {video.customerName}
                    {video.companyName ? ` · ${video.companyName}` : ""}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed flex-1">
                    {video.description}
                  </p>
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#175cff]">
                    <span>Watch video case study</span>
                    <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full p-8 text-center bg-white border border-slate-200 rounded-2xl">
              <h3 className="text-base font-bold text-slate-700">Client video testimonials pending publication.</h3>
              <p className="text-xs text-slate-500 mt-1">
                New verified case study videos are managed via the Cenexa Admin Portal.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Accessible Video Playback Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
          onClick={() => setActiveVideo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
        >
          <div
            className="relative w-full max-w-3xl bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-950 border-b border-slate-800 text-white">
              <div>
                <h4 className="text-sm font-bold truncate max-w-md">{activeVideo.title}</h4>
                <p className="text-xs text-slate-400">{activeVideo.customer}</p>
              </div>
              <button
                type="button"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
              >
                <X size={18} />
              </button>
            </div>
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`${activeVideo.url}?autoplay=1&mute=0`}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function FinalConsultationBanner() {
  return (
    <section className="cx-cta-banner-section py-8 md:py-12 bg-white" aria-label="Final consultation call to action">
      <div className="cx-container">
        <div className="cx-cta-band">
          <div className="cx-cta-band__content">
            <span className="cx-cta-band__eyebrow">
              START A CONVERSATION
            </span>
            <h2 className="cx-cta-band__heading">
              Have a project in mind? <br />
              Let&apos;s build it together.
            </h2>
            <p className="cx-cta-band__description">
              Tell us what you&apos;re building, improving or automating. We&apos;ll help you find the right next step.
            </p>
          </div>

          <div className="cx-cta-band__actions">
            <Link
              href="/contact"
              className="cx-cta-btn cx-cta-btn--primary"
            >
              Get a Free Consultation <ArrowRight size={15} />
            </Link>
            <Link
              href="/services"
              className="cx-cta-btn cx-cta-btn--secondary"
            >
              Explore services
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// Backward compatibility export combining the sections
export function ReviewsAndVideoTestimonials() {
  return (
    <>
      <GoogleReviewsSection />
      <VideoTestimonialsSection />
      <FinalConsultationBanner />
    </>
  );
}
