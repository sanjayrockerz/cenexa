import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Handshake, Lightbulb, ShieldCheck, Sparkles, MapPin, Building2, Calendar } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";

export const metadata: Metadata = {
  title: "About Cenexa Systems — Est. 2019",
  description: "Technology and marketing, under one roof. Established in 2019 in Chennai, serving growing businesses worldwide.",
};

const values = [
  [ShieldCheck, "Honesty", "Clear scopes, direct communication and no inflated claims."],
  [Sparkles, "Craft", "Thoughtful design and useful systems that respect the details."],
  [Lightbulb, "Results", "Work connected to a real business goal, not decoration for its own sake."],
  [Handshake, "Partnership", "A close working relationship that continues after launch."],
] as const;

export default function AboutPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="About Cenexa Systems · Est. 2019"
        title="Technology and marketing, under one roof."
        description="Founded in 2019, Cenexa Systems builds high-performance digital foundations, custom business software, billing systems and automated marketing engines for growing businesses worldwide."
        visual={pageHeroVisuals.about}
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Meet us in a consultation <ArrowRight size={15} />
        </Link>
      </PageHero>

      {/* Story Section */}
      <section className="cx-content-section cx-container">
        <div className="cx-story-grid">
          <div>
            <p className="cx-eyebrow">Our story</p>
            <h2 className="cx-display-title">One connected team for the work that moves a business forward.</h2>
          </div>
          <div className="cx-copy-stack">
            <p>
              Established in 2019, Cenexa Systems brings technology and marketing together because the strongest growth work is rarely isolated. A corporate website, internal business software, billing workflow, WhatsApp automation and marketing campaign should make sense as cohesive parts of the same operating model.
            </p>
            <p>
              We start with the way your team works today, then shape practical improvements that can be easily understood, reviewed and scaled over time.
            </p>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="cx-content-section cx-content-section--soft">
        <div className="cx-container">
          <div className="cx-section-heading-large">
            <p className="cx-eyebrow">What guides us</p>
            <h2>Useful, honest and built for momentum.</h2>
          </div>
          <div className="cx-value-grid">
            {values.map(([Icon, title, copy]) => (
              <article key={title}>
                <Icon size={22} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Registered Offices & Presence Section */}
      <section className="cx-content-section cx-container">
        <div className="mb-8">
          <p className="cx-eyebrow">Operating Presence &amp; Headquarters</p>
          <h2 className="cx-display-title">Registered Offices &amp; Locations</h2>
          <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl">
            Established in 2019, Cenexa Systems operates from Chennai with dedicated headquarters in Madhavaram and operational facilities in Red Hills.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 1st / Main Office */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-[#124BFF]/20 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="px-3 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Building2 size={13} /> Main Office (1st)
              </span>
              <span className="text-xs font-mono text-slate-400 font-semibold flex items-center gap-1">
                <Calendar size={12} /> Est. 2019
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-[#0B1F40] mb-2">Madhavaram Headquarters</h3>
            <div className="flex items-start gap-3 mt-3 text-sm text-slate-700 leading-relaxed">
              <MapPin size={18} className="text-[#124BFF] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">No. 24/25, Anna Street,</p>
                <p>Madhavaram, Chennai – 600060,</p>
                <p className="text-slate-500 text-xs mt-1">Tamil Nadu, India</p>
              </div>
            </div>
          </div>

          {/* Secondary Office */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Building2 size={13} /> Secondary Office
              </span>
              <span className="text-xs font-mono text-slate-400">Operations</span>
            </div>
            <h3 className="text-xl font-extrabold text-[#0B1F40] mb-2">Red Hills Facility</h3>
            <div className="flex items-start gap-3 mt-3 text-sm text-slate-700 leading-relaxed">
              <MapPin size={18} className="text-slate-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Mahalakshmi Nagar, GNT Road,</p>
                <p>Red Hills, Naravarikuppam,</p>
                <p className="text-slate-500 text-xs mt-1">Tamil Nadu – 600052, India</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mission, Vision & Global Reach */}
      <section className="cx-content-section cx-container">
        <div className="cx-mission-grid">
          <div>
            <p className="cx-eyebrow">Mission</p>
            <h2>Make complex technology easier to use and easier to grow with.</h2>
          </div>
          <div>
            <p className="cx-eyebrow">Vision</p>
            <h2>Give ambitious businesses a clearer path from idea to lasting capability.</h2>
          </div>
        </div>
        <div className="cx-reach-mini">
          <span>Global reach</span>
          <strong>Singapore · Malaysia · Thailand · Sri Lanka · USA · Canada · South Africa · UAE · Kuwait · Qatar · Australia</strong>
          <Link href="/global-presence">
            Explore the markets <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <div className="cx-container">
        <ConsultationCta title="Let’s talk about what your business needs next." />
      </div>
    </CorporatePage>
  );
}
