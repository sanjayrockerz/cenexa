import Link from "next/link";
import { Play, Video } from "lucide-react";
import { ConsultationLink, WhatsAppIcon } from "./shared";

export function ReviewsAndVideoTestimonials() {
  return <section className="cx-testimonials cx-container" data-reference-section="07" aria-label="Reviews, video testimonials and consultation">
    <div className="cx-reviews"><div className="cx-section-heading"><h2><span className="cx-google-mark" aria-hidden="true">G</span>Google Reviews</h2><span>Rating pending verification</span></div>
      <div className="cx-review-grid"><article className="cx-review-card cx-review-card--dependency"><h3>Approved Google reviews will appear here.</h3><p>No rating, review text or review count is published until supplied and verified.</p></article></div>
    </div>
    <div className="cx-videos"><h2><span className="cx-youtube-mark" aria-hidden="true"><Play size={12} fill="currentColor" /></span>Video Testimonials</h2><div className="cx-video-grid"><div className="cx-video-card cx-video-card--dependency"><Video className="cx-video-placeholder" size={30} aria-hidden="true" /><span>Approved video testimonials pending.</span></div></div></div>
    <ConsultationCTA />
  </section>;
}

export function ConsultationCTA() {
  return <aside className="cx-consultation" data-reference-section="08" aria-labelledby="consultation-heading"><h2 id="consultation-heading">Let&apos;s grow your business together.</h2><p>Get a free consultation and discover how Cenexa Systems can support your goals.</p><div><ConsultationLink light /><Link href="/contact#whatsapp" className="cx-button cx-button--outline-light"><WhatsAppIcon />Chat on WhatsApp</Link></div></aside>;
}
