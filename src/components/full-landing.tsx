import Link from "next/link";
import { ArrowRight, CheckSquare, Globe2, Headphones, Layers3, MessageSquare } from "lucide-react";
import { CorporatePage } from "./corporate-page";
import { GlobalMarketsStrip, HeroSection, IndustriesStrip, OurServicesSection } from "./landing/sections";
import { SelectedWorkSection, ProcessSection } from "./landing/portfolio-process";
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

      {/* 9. Google Reviews */}
      <GoogleReviewsSection />

      {/* 10. Video Testimonials */}
      <VideoTestimonialsSection />

      {/* 11. Final Consultation CTA */}
      <FinalConsultationBanner />

      {/* 12. Footer (rendered by CorporatePage) */}
    </CorporatePage>
  );
}

function WhyCenexaSection() {
  const row1 = [
    {
      icon: Layers3,
      title: "One connected partner",
      copy: "Technology and marketing, working together under one roof.",
    },
    {
      icon: Globe2,
      title: "Global understanding",
      copy: "International experience with an understanding of local needs.",
    },
    {
      icon: CheckSquare,
      title: "Built around your business",
      copy: "Tailored solutions rather than one-size-fits-all templates.",
    },
  ] as const;

  const row2 = [
    {
      icon: MessageSquare,
      title: "Clear communication",
      copy: "Honest timelines, regular updates and straightforward communication.",
    },
    {
      icon: Headphones,
      title: "Support after launch",
      copy: "Long-term support to keep your systems and business growing.",
    },
  ] as const;

  return (
    <section id="why" className="py-16 md:py-20 bg-white" aria-labelledby="why-heading">
      <div className="cx-container">
        {/* Header */}
        <div className="mb-10">
          <span className="cx-section-pill">WHY CENEXA</span>
          <h2 id="why-heading" className="text-3xl md:text-4xl lg:text-[42px] font-extrabold text-[#0d2240] tracking-tight mt-3">
            Why businesses choose <br className="hidden sm:inline" />
            <span className="text-[#124BFF]">Cenexa Systems.</span>
          </h2>
          <p className="text-slate-600 text-base md:text-lg mt-3 max-w-2xl leading-relaxed">
            One technology and marketing partner, built around the way your business works.
          </p>
        </div>

        {/* 3 cards top row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {row1.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="p-6 md:p-7 rounded-2xl border border-blue-100 bg-white shadow-xs hover:border-[#124BFF]/30 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="text-base md:text-lg font-extrabold text-[#0d2240] mb-2">{item.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{item.copy}</p>
              </article>
            );
          })}
        </div>

        {/* 2 cards bottom row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {row2.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="p-6 md:p-7 rounded-2xl border border-blue-100 bg-white shadow-xs hover:border-[#124BFF]/30 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="text-base md:text-lg font-extrabold text-[#0d2240] mb-2">{item.title}</h3>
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
    <section className="cx-stats py-10 bg-[#0d2240] text-white" aria-label="Cenexa at a glance">
      <div className="cx-container">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="p-4 border-r border-slate-700/50 last:border-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">11</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1 block">Markets in Brief</span>
          </div>
          <div className="p-4 border-r border-slate-700/50 last:border-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">6</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1 block">Core Capabilities</span>
          </div>
          <div className="p-4 border-r border-slate-700/50 last:border-0">
            <strong className="block text-3xl md:text-4xl font-extrabold text-white font-mono">5</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1 block">Step Process</span>
          </div>
          <div className="p-4">
            <strong className="block text-3xl md:text-4xl font-extrabold text-[#29c7a0] font-mono">0</strong>
            <span className="text-xs uppercase tracking-wider text-slate-400 mt-1 block">Invented Claims</span>
          </div>
        </div>
      </div>
    </section>
  );
}
