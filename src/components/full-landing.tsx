import Link from "next/link";
import { ArrowRight, Globe2, Layers3, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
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
  const points = [
    [Globe2, "Built for global growth", "Local context, international ambition and one team across 11 markets."],
    [Layers3, "One connected system", "Strategy, design, engineering and marketing working from the same brief."],
    [ShieldCheck, "Practical by design", "Clear scopes, useful tools and calm communication from first call to launch."],
    [Sparkles, "Modern technology", "AI automation, software and digital experiences that keep your business moving."],
    [UsersRound, "Close to the business", "We make the complex understandable and stay accountable after launch."],
  ] as const;

  return (
    <section id="why" className="cx-proof py-16 md:py-20 bg-white" aria-labelledby="why-heading">
      <div className="cx-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <span className="cx-section-pill">WHY CENEXA</span>
            <h2 id="why-heading" className="text-3xl md:text-4xl font-extrabold text-[#0d2240] tracking-tight mt-3">
              A technology partner
              <br />
              <span className="text-[#175cff]">built around momentum.</span>
            </h2>
            <p className="text-slate-600 text-base mt-3 leading-relaxed">
              We combine the clarity of a focused team with the range businesses need to grow across channels, systems and
              markets worldwide.
            </p>
            <div className="mt-6">
              <Link href="/about" className="inline-flex items-center gap-2 text-sm font-bold text-[#175cff] hover:underline">
                Meet the team and leadership <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {points.map(([Icon, title, copy]) => (
              <article key={title} className="p-5 rounded-xl border border-slate-200 bg-[#f8fbff] flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-lg bg-blue-100 text-[#175cff] flex items-center justify-center shrink-0">
                  <Icon size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0d2240] mb-1">{title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{copy}</p>
                </div>
              </article>
            ))}
          </div>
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
