"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Pause, Play, Play as PlayIcon, Video, X } from "lucide-react";
import { VideoTestimonialEntity } from "@/types/admin";
import { getPublicSettings } from "@/lib/public-settings-client";
import { VideoTestimonialPlayer } from "@/components/video-testimonial-player";
import styles from "./google-reviews-carousel.module.css";

type ReviewContent = { reviewsSectionVisible?: boolean; googleReviewWriteUrl?: string; googleReviewsViewUrl?: string };
type PublicReview = { id: string; customerName: string; reviewText: string; rating: number; avatarUrl?: string; displayOrder: number };

const staticReviewArtwork: Record<string, { src: string; text: string }> = {
  "pooja shankar": { src: "/reviews/avatars/pooja-shankar.png", text: "Thank you soo much for your support and services, we are happy with software it's a very easy and understandable the process for work." },
  "thenn nadu": { src: "/reviews/avatars/thenn-nadu.png", text: "Cenexa system has custom made as per our requirements in Malaysia. Easy access and made our work easy. Good job." },
  fiyaza: { src: "/reviews/avatars/fiyaza.png", text: "Very friendly and easy-to-use billing app. The team provided excellent service and set up the invoice system perfectly on my phone. They were very friendly, helpful, and explained everything clearly. Really happy with their service. Highly recommended! 👍" },
  "bose venkadesan": { src: "/reviews/avatars/bose-venkadesan.png", text: "Cenexa system very professional work and more passionate, i found them on Instagram i had explained about my needs accordingly he suggested advanced many futures in the software for my cake shop eventually completed by them, all the work ..." },
  "gokul m": { src: "/reviews/avatars/gokul-m.png", text: 'I highly recommend Cenexa system as a software creator. And their communication was excellent. They kept us updated at every stage of the development process and quickly addressed any bugs or revisions. A truly seamless experience."' },
  "nanthini ramesh": { src: "/reviews/avatars/nanthini-ramesh.png", text: "We are very happy with the service provided by the Cenexa team. They explained everything clearly and patiently, making it easy for us to understand and use the textile shop billing software. They prepared the software according to our requirements. Thank you for your excellent support and service" },
};

export function GoogleReviewsSection() {
  const [content, setContent] = useState<ReviewContent>({});
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [paused, setPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const touchStartX = useRef<number | null>(null);
  useEffect(() => {
    let active = true;
    Promise.all([
      getPublicSettings(),
      fetch("/api/public-reviews", { cache: "no-store" }).then((response) => {
        if (!response.ok) throw new Error("Could not load reviews");
        return response.json() as Promise<{ reviews: PublicReview[] }>;
      }),
    ]).then(([settings, result]) => {
      if (!active) return;
      setContent(settings);
      setReviews(result.reviews || []);
    }).catch(() => { if (active) setReviews([]); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const track = trackRef.current;
    const sequence = track?.firstElementChild as HTMLElement | null;
    if (!track || !sequence || reviews.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let previousTime = 0;
    const startsAt = performance.now() + 1200;
    const step = (now: number) => {
      const cycleWidth = sequence.offsetWidth + Number.parseFloat(getComputedStyle(sequence).columnGap || "0");
      if (previousTime && now >= startsAt && !paused && !interactionPaused && cycleWidth > 0) {
        offsetRef.current = (offsetRef.current + (now - previousTime) * 0.026) % cycleWidth;
      }
      track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      previousTime = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reviews.length, paused, interactionPaused]);
  if (content.reviewsSectionVisible === false || reviews.length === 0) return null;
  const reviewLink = content.googleReviewWriteUrl || content.googleReviewsViewUrl;
  const orderedReviews = [...reviews].sort((a, b) => a.displayOrder - b.displayOrder);
  const move = (direction: "previous" | "next") => {
    const track = trackRef.current;
    const sequence = track?.firstElementChild as HTMLElement | null;
    const firstCard = sequence?.firstElementChild as HTMLElement | null;
    if (!track || !sequence || !firstCard) return;
    const gap = Number.parseFloat(getComputedStyle(sequence).columnGap || "0");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      viewportRef.current?.scrollBy({ left: (direction === "next" ? 1 : -1) * (firstCard.offsetWidth + gap), behavior: "smooth" });
      return;
    }
    const cycleWidth = sequence.offsetWidth + gap;
    if (!cycleWidth) return;
    offsetRef.current = (offsetRef.current + (direction === "next" ? 1 : -1) * (firstCard.offsetWidth + gap) + cycleWidth) % cycleWidth;
    track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
  };
  return <section id="reviews" className={`cx-reviews-section ${styles.section}`} aria-labelledby="reviews-heading">
    <div className="cx-container" onFocusCapture={() => setInteractionPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteractionPaused(false); }}>
      <h2 id="reviews-heading" className={styles.heading}>Google Reviews</h2>
      <div className={styles.carouselFrame}>
        <div ref={viewportRef} tabIndex={0} aria-label="Customer Google reviews carousel" className={styles.viewport} onMouseEnter={() => setInteractionPaused(true)} onMouseLeave={() => setInteractionPaused(false)} onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; setInteractionPaused(true); }} onTouchEnd={(event) => { const endX = event.changedTouches[0]?.clientX; const startX = touchStartX.current; if (typeof endX === "number" && typeof startX === "number" && Math.abs(endX - startX) > 36) move(endX > startX ? "previous" : "next"); touchStartX.current = null; setInteractionPaused(false); }} onKeyDown={(event) => { if (event.key === "ArrowLeft") move("previous"); if (event.key === "ArrowRight") move("next"); }}>
          <div ref={trackRef} className={styles.track} aria-live="off">
            {[orderedReviews, orderedReviews].map((sequenceReviews, groupIndex) => <div key={groupIndex} className={styles.sequence} aria-hidden={groupIndex === 1 ? true : undefined}>
            {sequenceReviews.map((review) => {
              const fallbackArtwork = staticReviewArtwork[review.customerName.trim().toLowerCase()];
              const isStarterArtwork = fallbackArtwork?.text === review.reviewText;
              const avatar = isStarterArtwork && (!review.avatarUrl || isLegacyReviewArtwork(review.avatarUrl))
                ? fallbackArtwork.src
                : review.avatarUrl;
              return <article key={`${review.id}-${groupIndex}`} className={styles.card}>
                <div className={styles.cardCopy}>
                  <div className={styles.reviewHeader}>
                    {avatar ? <Image src={avatar} alt="" aria-hidden="true" width={56} height={56} unoptimized loading={review.displayOrder < 4 ? "eager" : "lazy"} draggable={false} className={styles.avatar} /> : <span className={styles.avatarFallback} aria-hidden="true">{review.customerName.trim().charAt(0).toUpperCase()}</span>}
                    <div className={styles.reviewerDetails}>
                      <p className={styles.customerName}>{review.customerName}</p>
                      <span className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}</span>
                    </div>
                  </div>
                  <p className={styles.reviewText}>{review.reviewText}</p>
                </div>
              </article>;
            })}
            </div>)}
          </div>
        </div>
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.controlButton} onClick={() => move("previous")} aria-label="Move reviews to previous cards"><ArrowLeft size={17} /></button>
        <button type="button" className={styles.controlButton} onClick={() => setPaused((value) => !value)} aria-label={paused ? "Resume review carousel" : "Pause review carousel"}>{paused ? <PlayIcon size={16} /> : <Pause size={16} />}</button>
        <button type="button" className={styles.controlButton} onClick={() => move("next")} aria-label="Move reviews to next cards"><ArrowRight size={17} /></button>
      </div>
      {reviewLink && <div className={styles.ctaWrap}><a href={reviewLink} target="_blank" rel="noopener noreferrer" className={styles.cta}><span aria-hidden="true">＋</span> Add Google Review</a></div>}
    </div>
  </section>;
}

function isLegacyReviewArtwork(url: string) {
  return url.startsWith("/reviews/cards/") || url.includes("/storage/v1/object/public/website-review-images/reviews/cards/");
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
