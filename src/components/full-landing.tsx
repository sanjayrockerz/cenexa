import Link from "next/link";
import { ArrowRight, CheckSquare, Globe2, Headphones, Layers3, MessageSquare } from "lucide-react";
import { CorporatePage } from "./corporate-page";
import { GlobalMarketsStrip, HeroSection, IndustriesStrip, OurServicesSection } from "./landing/sections";
import { SelectedWorkSection, ProcessSection } from "./landing/portfolio-process";
import { InstagramReelsSection } from "./landing/instagram-reels";
import { GoogleReviewsSection, VideoTestimonialsSection, FinalConsultationBanner } from "./landing/testimonials";

export function FullLanding() {
  return (
    <CorporatePage>
      {/* 1. Hero */}
      <HeroSection />

      {/* 2. International Markets Strip */}
      <GlobalMarketsStrip />

      {/* 3. Six Core Services */}
      <OurServicesSection />

      {/* 4. Why Cenexa Systems */}
      <WhyCenexaSection />

      {/* 5. Verified Numbers Strip */}
      <StatsStrip />

      {/* 6. Industries */}
      <IndustriesStrip />

      {/* 7. Selected Work */}
      <SelectedWorkSection />

      {/* 8. Our Process */}
      <ProcessSection />

      {/* 9. Instagram Reels Showcase */}
      <InstagramReelsSection />

      {/* 10. Google Reviews */}
      <GoogleReviewsSection />

      {/* 11. Video Testimonials */}
      <VideoTestimonialsSection />

      {/* 12. Final Consultation CTA */}
      <FinalConsultationBanner />

      {/* 13. Footer (rendered by CorporatePage) */}
    </CorporatePage>
  );
}

function WhyCenexaSection() {
  const benefits = [
    {
      icon: Layers3,
      title: "One connected partner",
      copy: "Technology and marketing, working together under one roof.",
      wide: false,
    },
    {
      icon: Globe2,
      title: "Global understanding",
      copy: "International experience with an understanding of local needs.",
      wide: false,
    },
    {
      icon: CheckSquare,
      title: "Built around your business",
      copy: "Tailored solutions rather than one-size-fits-all templates.",
      wide: false,
    },
    {
      icon: MessageSquare,
      title: "Clear communication",
      copy: "Honest timelines, regular updates and straightforward communication.",
      wide: true,
    },
    {
      icon: Headphones,
      title: "Support after launch",
      copy: "Long-term support to keep your systems and business growing.",
      wide: true,
    },
  ] as const;

  return (
    <section id="why" className="why-cenexa-section py-16 md:py-20 bg-white" aria-labelledby="why-heading">
      <div className="cx-container">
        {/* Section Heading with 36-40px desktop, 26-28px mobile, 700 weight, ~1.15 line-height */}
        <div className="mb-10 max-w-2xl">
          <span className="cx-section-pill">WHY CENEXA</span>
          <h2
            id="why-heading"
            className="text-[26px] sm:text-[30px] md:text-[38px] font-bold text-[#0d2240] tracking-tight leading-[1.15] mt-3"
          >
            Why businesses choose <br className="hidden sm:inline" />
            <span className="text-[#124BFF]">Cenexa Systems.</span>
          </h2>
          <p className="text-slate-600 text-base md:text-lg mt-3.5 leading-relaxed">
            One technology and marketing partner, built around the way your business works.
          </p>
        </div>

        {/* 6-track grid: row 1 has 3 cards (span 2 each), row 2 has 2 cards (span 3 each) */}
        <div className="why-cenexa-grid">
          {benefits.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className={`why-cenexa-card ${item.wide ? "why-cenexa-card--wide" : ""} p-6 md:p-7 rounded-2xl border border-blue-100 bg-white shadow-xs hover:border-[#124BFF]/30 transition-all flex flex-col justify-start`}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center mb-4 shrink-0">
                  <Icon size={20} />
                </div>
                <h3 className="text-base md:text-lg font-bold text-[#0d2240] mb-2">{item.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{item.copy}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StatsStrip() {
  return (
    <section className="cx-numbers-strip py-10 bg-[#0d2240] text-white" aria-label="Cenexa at a glance">
      <div className="cx-container">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          <div className="p-4 border-r border-slate-700/50 last:border-0 min-w-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">11+</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1.5 block">Markets Worldwide</span>
          </div>
          <div className="p-4 border-r border-slate-700/50 last:border-0 min-w-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">6</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1.5 block">Connected Capabilities</span>
          </div>
          <div className="p-4 border-r border-slate-700/50 last:border-0 min-w-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">5</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1.5 block">Step Process</span>
          </div>
          <div className="p-4 min-w-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-[#29c7a0] font-mono">4.9/5</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1.5 block">Client Satisfaction</span>
          </div>
        </div>
      </div>
    </section>
  );
}
