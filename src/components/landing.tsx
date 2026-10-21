import { CenexaHeader } from "./cenexa-header";
import { CenexaFooter } from "./cenexa-footer";
import { HeroSection, GlobalMarketsStrip, ServicesGrid, IndustriesStrip } from "./landing/sections";
import { PortfolioAndProcess } from "./landing/portfolio-process";
import { ReviewsAndVideoTestimonials } from "./landing/testimonials";
import { ReferenceAnnotations } from "./landing/reference-annotations";
import { ArrowRight, Globe2, Layers3, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import Link from "next/link";

export function Landing() {
  return <div className="corporate-page">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <CenexaHeader />
    <main id="main-content">
      <HeroSection />
      <GlobalMarketsStrip />
      <ServicesGrid />
      <WhyCenexa />
      <StatsStrip />
      <IndustriesStrip />
      <PortfolioAndProcess />
      <ReviewsAndVideoTestimonials />
    </main>
    <CenexaFooter />
    <ReferenceAnnotations />
  </div>;
}

function WhyCenexa() {
  const points = [
    [Globe2, "Built for global growth", "Local context, international ambition and one team across 11 markets."],
    [Layers3, "One connected system", "Strategy, design, engineering and marketing working from the same brief."],
    [ShieldCheck, "Practical by design", "Clear scopes, useful tools and calm communication from first call to launch."],
    [Sparkles, "Modern technology", "AI automation, software and digital experiences that keep your business moving."],
    [UsersRound, "Close to the business", "We make the complex understandable and stay accountable after launch."],
  ] as const;
  return <section className="cx-proof cx-container" aria-labelledby="why-heading"><div className="cx-proof__intro"><p className="cx-eyebrow">WHY CENEXA</p><h2 id="why-heading">A technology partner<br /><span>built around momentum.</span></h2><p>We combine the clarity of a focused team with the range businesses need to grow across channels, systems and markets.</p><Link href="/about" className="cx-text-link">Meet Cenexa <ArrowRight size={14} /></Link></div><div className="cx-proof__grid">{points.map(([Icon, title, copy]) => <article key={title}><span className="cx-proof__icon"><Icon size={19} /></span><div><h3>{title}</h3><p>{copy}</p></div></article>)}</div></section>;
}

function StatsStrip() {
  return <section className="cx-stats" aria-label="Cenexa at a glance"><div className="cx-container cx-stats__inner"><div><strong>11</strong><span>markets in the brief</span></div><div><strong>6</strong><span>connected capabilities</span></div><div><strong>5</strong><span>steps in the process</span></div><div><strong>0</strong><span>invented proof points</span></div></div></section>;
}
