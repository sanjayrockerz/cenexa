"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Play, Video, X } from "lucide-react";
import { WhatsAppIcon } from "./shared";
import { INITIAL_WEBSITE_REVIEWS, INITIAL_VIDEO_TESTIMONIALS } from "@/lib/data/master-data-fixtures";

export function GoogleReviewsSection() {
  const publishedReviews = INITIAL_WEBSITE_REVIEWS.filter((r) => r.status === "PUBLISHED");
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 shrink-0">
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {publishedReviews.length} Verified Reviews
            </span>
            <span className="text-amber-500 flex items-center gap-0.5">
              {"★".repeat(5)}
            </span>
          </div>
        </div>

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
                        <span className="w-10 h-10 rounded-full bg-[#175cff]/10 text-[#175cff] font-bold flex items-center justify-center text-sm shrink-0">
                          {rev.customerName.charAt(0)}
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
                      <span className="text-slate-400 text-[11px] ml-1.5 font-medium">5.0</span>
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
  const publishedVideos = INITIAL_VIDEO_TESTIMONIALS.filter((v) => v.status === "PUBLISHED");
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string; customer: string } | null>(null);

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
                    {Math.floor(video.videoDurationSeconds / 60)}:{(video.videoDurationSeconds % 60).toString().padStart(2, "0")}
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
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hello Cenexa Systems, I would like to schedule a free consultation.");

  return (
    <section className="cx-cta-banner-section py-16 md:py-20 bg-white" aria-label="Final consultation call to action">
      <div className="cx-container">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1040db] via-[#144ceb] to-[#175cff] text-white p-8 md:p-12 lg:p-14 shadow-xl">
          {/* Subtle background decoration */}
          <div className="absolute right-0 top-0 -mt-12 -mr-12 w-96 h-96 rounded-full bg-white/5 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold tracking-wider uppercase mb-3">
                LET US BUILD TOGETHER
              </span>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Ready to grow your business? Let us talk.
              </h2>
              <p className="text-white/90 text-base md:text-lg mt-3 leading-relaxed max-w-xl">
                Tell us what you are looking to build, automate or scale. We will help you identify the most practical, high-impact next step for your team.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#1040db] font-bold text-sm shadow-md hover:bg-slate-50 transition-all hover:-translate-y-0.5 text-center"
              >
                Get a Free Consultation <ArrowRight size={16} />
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#25d366]/20 border border-white/30 text-white font-bold text-sm hover:bg-[#25d366]/30 transition-all text-center"
              >
                <WhatsAppIcon className="w-4 h-4 text-white" />
                Chat on WhatsApp
              </a>
            </div>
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
