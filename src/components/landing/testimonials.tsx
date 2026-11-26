"use client";

import { useState } from "react";
import { Play, Video, X } from "lucide-react";
import { ConsultationLink, WhatsAppIcon } from "./shared";
import { INITIAL_WEBSITE_REVIEWS, INITIAL_VIDEO_TESTIMONIALS } from "@/lib/data/master-data-fixtures";

export function ReviewsAndVideoTestimonials() {
  const publishedReviews = INITIAL_WEBSITE_REVIEWS.filter((r) => r.status === "PUBLISHED");
  const publishedVideos = INITIAL_VIDEO_TESTIMONIALS.filter((v) => v.status === "PUBLISHED");
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string; customer: string } | null>(null);

  return (
    <>
      <section
        className="cx-testimonials cx-container"
        data-reference-section="07"
        aria-label="Reviews, video testimonials and consultation"
      >
        {/* Google Reviews Column */}
        <div className="cx-reviews">
          <div className="cx-section-heading">
            <h2>
              <span className="cx-google-mark" aria-hidden="true">
                G
              </span>
              Google Reviews
            </h2>
            <span className="text-xs text-slate-500 font-medium">({publishedReviews.length} published)</span>
          </div>
          <p className="text-[11px] text-slate-500 mb-4">
            Demonstration preview. Verified client reviews publish directly from the Admin Content Management module.
          </p>

          <div className="cx-review-grid">
            {publishedReviews.length > 0 ? (
              publishedReviews.slice(0, 3).map((rev) => (
                <article key={rev.id} className="cx-review-card">
                  <div>
                    <span className="cx-review-avatar" aria-hidden="true">
                      {rev.customerName.charAt(0)}
                    </span>
                    <div>
                      <h3>
                        {rev.customerName}
                        {rev.companyName ? ` · ${rev.companyName}` : ""}
                      </h3>
                      <div className="text-[9px] text-amber-500 font-bold" aria-label={`${rev.rating} out of 5 stars`}>
                        {"★".repeat(rev.rating)}
                      </div>
                    </div>
                  </div>
                  <p title={rev.reviewText}>{rev.reviewText}</p>
                  <span className="cx-google-mark" aria-hidden="true">
                    G
                  </span>
                </article>
              ))
            ) : (
              <article className="cx-review-card cx-review-card--dependency">
                <h3>Approved Google reviews will appear here.</h3>
                <p>No rating, review text or review count is published until supplied and verified.</p>
              </article>
            )}
          </div>
        </div>

        {/* Video Testimonials Column */}
        <div className="cx-videos">
          <h2>
            <span className="cx-youtube-mark" aria-hidden="true">
              <Play size={12} fill="currentColor" />
            </span>
            Video Testimonials
          </h2>
          <p className="text-[11px] text-slate-500 mb-4">
            Demonstration showcase. Client video stories with interactive modal playback.
          </p>

          <div className="cx-video-grid">
            {publishedVideos.length > 0 ? (
              publishedVideos.slice(0, 3).map((video) => (
                <div key={video.id} className="cx-video-card">
                  <Video className="cx-video-placeholder" size={30} aria-hidden="true" />
                  <button
                    type="button"
                    aria-label={`Play testimonial from ${video.customerName}`}
                    onClick={() =>
                      setActiveVideo({
                        title: video.videoTitle,
                        url: video.videoUrl,
                        customer: `${video.customerName}${video.companyName ? ` · ${video.companyName}` : ""}`,
                      })
                    }
                  >
                    <Play size={14} fill="currentColor" />
                  </button>
                  <span title={video.videoTitle}>
                    {video.customerName}
                    {video.companyName ? ` · ${video.companyName}` : ""}
                  </span>
                </div>
              ))
            ) : (
              <div className="cx-video-card cx-video-card--dependency">
                <Video className="cx-video-placeholder" size={30} aria-hidden="true" />
                <span>Approved video testimonials pending.</span>
              </div>
            )}
          </div>
        </div>

        {/* Consultation CTA Card */}
        <ConsultationCTA />
      </section>

      {/* Video Modal Player (Plays only on user interaction, no sound autoplay) */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
          onClick={() => setActiveVideo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
        >
          <div
            className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl w-full max-w-2xl overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">{activeVideo.title}</h4>
                <p className="text-xs text-slate-400">{activeVideo.customer}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="text-slate-400 hover:text-white font-bold px-2 py-1"
                aria-label="Close video"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative aspect-video bg-black flex items-center justify-center">
              <iframe
                src={activeVideo.url}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>

            <div className="p-3 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
              <span>Verified Client Testimonial</span>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-white font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ConsultationCTA() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hi Cenexa Systems, I would like to inquire about your services.");

  return (
    <aside className="cx-consultation" data-reference-section="08" aria-labelledby="consultation-heading">
      <h2 id="consultation-heading">Let&apos;s grow your business together.</h2>
      <p>Get a free consultation and discover how Cenexa Systems can support your goals.</p>
      <div>
        <ConsultationLink light />
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cx-button cx-button--outline-light"
          aria-label="Chat on WhatsApp with Cenexa Systems"
        >
          <WhatsAppIcon />
          Chat on WhatsApp
        </a>
      </div>
    </aside>
  );
}
