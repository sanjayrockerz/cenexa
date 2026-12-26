"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Play, Video, X } from "lucide-react";
import { VideoTestimonialEntity } from "@/types/admin";
import { getPublicSettings } from "@/lib/public-settings-client";
import { VideoTestimonialPlayer } from "@/components/video-testimonial-player";
import styles from "./google-reviews-carousel.module.css";

type ReviewContent = { reviewsSectionVisible?: boolean; googleReviewWriteUrl?: string; googleReviewsViewUrl?: string };
type CapturedGoogleReview = { id: string; name: string; src: string; width: number; height: number };
type PublicReviewApiItem = { id: string; customerName: string; avatarUrl?: string; displayOrder?: number };

const capturedGoogleReviews: CapturedGoogleReview[] = [
  {
    id: "sscreatives",
    name: "SScreatives",
    src: "/reviews/google-captures/google-review-sscreatives.png",
    width: 1211,
    height: 346,
  },
  {
    id: "ananthi-manoharan",
    name: "Ananthi Manoharan",
    src: "/reviews/google-captures/google-review-ananthi-manoharan.png",
    width: 1221,
    height: 369,
  },
  {
    id: "fiyaza",
    name: "fiyaza",
    src: "/reviews/google-captures/google-review-fiyaza.png",
    width: 1212,
    height: 367,
  },
  {
    id: "gokul-m",
    name: "Gokul M",
    src: "/reviews/google-captures/google-review-gokul-m.png",
    width: 1209,
    height: 397,
  },
];

function isScreenshotUrl(url?: string): url is string {
  return Boolean(url && !url.startsWith("/reviews/avatars/"));
}

export function GoogleReviewsSection() {
  const [content, setContent] = useState<ReviewContent | null>(null);
  const [reviews, setReviews] = useState<CapturedGoogleReview[]>(capturedGoogleReviews);
  const [previewReview, setPreviewReview] = useState<CapturedGoogleReview | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPublicSettings().catch(() => ({})),
      fetch("/api/public-reviews", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ]).then(([settings, publicReviewsPayload]) => {
      if (!active) return;
      setContent(settings);
      const apiReviews = Array.isArray(publicReviewsPayload?.reviews)
        ? (publicReviewsPayload.reviews as PublicReviewApiItem[]).filter((item) => isScreenshotUrl(item.avatarUrl))
        : [];
      if (!apiReviews.length) return;

      const byName = new Map<string, PublicReviewApiItem>();
      const extra: CapturedGoogleReview[] = [];
      for (const item of apiReviews) {
        const key = item.customerName.trim().toLowerCase();
        if (capturedGoogleReviews.some((base) => base.name.trim().toLowerCase() === key)) {
          byName.set(key, item);
        } else if (item.avatarUrl) {
          extra.push({
            id: item.id,
            name: item.customerName,
            src: item.avatarUrl,
            width: 1200,
            height: 380,
          });
        }
      }

      const mergedDefaults = capturedGoogleReviews.map((base) => {
        const override = byName.get(base.name.trim().toLowerCase());
        return override?.avatarUrl ? { ...base, src: override.avatarUrl } : base;
      });
      setReviews([...mergedDefaults, ...extra]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!previewReview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewReview(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewReview]);

  if (!content || content.reviewsSectionVisible === false) return null;
  const reviewLink = content.googleReviewWriteUrl || content.googleReviewsViewUrl;
  return (
    <section id="reviews" className={`cx-reviews-section ${styles.section}`} aria-labelledby="reviews-heading">
      <div className={`cx-container ${styles.container}`}>
        <h2 id="reviews-heading" className={styles.heading}>Google Reviews</h2>
        <div className={styles.reviewGrid}>
          {reviews.map((review) => (
            <figure key={review.id} className={styles.card}>
              <button
                type="button"
                className={styles.cardButton}
                onClick={() => setPreviewReview(review)}
                aria-label={`View full-resolution Google review screenshot by ${review.name}`}
              >
                <Image
                  src={review.src}
                  alt={`Google review by ${review.name}`}
                  width={review.width}
                  height={review.height}
                  unoptimized
                  draggable={false}
                  className={styles.reviewImage}
                />
              </button>
            </figure>
          ))}
        </div>
        {reviewLink && (
          <div className={styles.ctaWrap}>
            <a href={reviewLink} target="_blank" rel="noopener noreferrer" className={styles.cta}>
              <span aria-hidden="true">＋</span> Add Google Review
            </a>
          </div>
        )}
      </div>

      {previewReview && (
        <div
          className={styles.lightboxBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={`Full-resolution Google review by ${previewReview.name}`}
          onClick={() => setPreviewReview(null)}
        >
          <div className={styles.lightboxDialog} onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className={styles.lightboxClose}
              onClick={() => setPreviewReview(null)}
              aria-label="Close full-resolution review preview"
            >
              <X size={18} />
            </button>
            <div className={styles.lightboxScroll}>
              <Image
                src={previewReview.src}
                alt={`Full-resolution Google review by ${previewReview.name}`}
                width={previewReview.width}
                height={previewReview.height}
                unoptimized
                draggable={false}
                className={styles.lightboxImage}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function VideoTestimonialsSection() {
  const [visible, setVisible] = useState(false);
  const [publishedVideos, setPublishedVideos] = useState<VideoTestimonialEntity[]>([]);
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string; customer: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function syncSettings() {
      try {
        const { getWebsitePublicSettings, getVideoTestimonials } = await import("@/lib/data/website-content");
        const [s, vids] = await Promise.all([
          getWebsitePublicSettings(),
          getVideoTestimonials({ status: "PUBLISHED" }),
        ]);
        if (!active) return;
        const nextVideos = Array.isArray(vids) ? vids : [];
        setPublishedVideos(nextVideos);
        setVisible(s.testimonialsSectionVisible !== false && nextVideos.length > 0);
      } catch {
        if (active) setVisible(false);
      }
    }
    syncSettings();
    return () => {
      active = false;
    };
  }, []);

  if (!visible || publishedVideos.length === 0) return null;

  return (
    <section id="testimonials" className="cx-videos-section cx-public-section bg-[#f8fbff] border-t border-slate-200/80" aria-labelledby="videos-heading">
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
          {publishedVideos.map((video) => (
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
            ))}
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
              <VideoTestimonialPlayer url={activeVideo.url} title={activeVideo.title} autoPlay />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function FinalConsultationBanner() {
  return (
    <section className="cx-cta-banner-section cx-public-section bg-white" aria-label="Final consultation call to action">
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
