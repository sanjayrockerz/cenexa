import Link from "next/link";
import { ArrowRight, Check, Globe2, Layers3, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { CorporatePage } from "./corporate-page";
import { GlobalMarketsStrip, HeroSection, IndustriesStrip, OurServicesSection } from "./landing/sections";
import { PortfolioAndProcess } from "./landing/portfolio-process";
import { ReviewsAndVideoTestimonials } from "./landing/testimonials";

export function FullLanding() {
  return (
    <CorporatePage>
      {/* 1. Hero with Character Scene & Service Visuals */}
      <HeroSection />

      {/* 2. International Markets Strip */}
      <GlobalMarketsStrip />

      {/* 3. Six Core Service Cards */}
      <OurServicesSection />

      {/* 4. Why Cenexa Systems */}
      <WhyCenexa />

      {/* 5. Simplified Ecosystem & Product Preview ("From idea to impact") */}
      <EcosystemSection />

      {/* 6. Verified Credibility Information */}
      <StatsStrip />

      {/* 7. Industries Served */}
      <IndustriesStrip />

      {/* 8 & 9. Selected Work (Portfolio) and Five-Step Delivery Process */}
      <PortfolioAndProcess />

      {/* 10, 11 & 12. Google Reviews, Video Testimonials & Consultation CTA */}
      <ReviewsAndVideoTestimonials />
    </CorporatePage>
  );
}

function WhyCenexa() {
  const points = [
    [Globe2, "Built for global growth", "Local context, international ambition and one team across 11 markets."],
    [Layers3, "One connected system", "Strategy, design, engineering and marketing working from the same brief."],
    [ShieldCheck, "Practical by design", "Clear scopes, useful tools and calm communication from first call to launch."],
    [Sparkles, "Modern technology", "AI automation, software and digital experiences that keep your business moving."],
    [UsersRound, "Close to the business", "We make the complex understandable and stay accountable after launch."],
  ] as const;

  return (
    <section className="cx-proof cx-container" aria-labelledby="why-heading">
      <div className="cx-proof__intro">
        <span className="cx-section-pill">WHY CENEXA</span>
        <h2 id="why-heading">
          A technology partner
          <br />
          <span>built around momentum.</span>
        </h2>
        <p>
          We combine the clarity of a focused team with the range businesses need to grow across channels, systems and
          markets.
        </p>
        <Link href="/about" className="cx-text-link">
          Meet Cenexa <ArrowRight size={14} />
        </Link>
      </div>
      <div className="cx-proof__grid">
        {points.map(([Icon, title, copy]) => (
          <article key={title}>
            <span className="cx-proof__icon">
              <Icon size={19} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function EcosystemSection() {
  return (
    <section className="landing-intro-section" aria-labelledby="ecosystem-heading">
      <div className="cx-container">
        <div className="landing-section-label">
          <span className="cx-section-pill">CENEXA ECOSYSTEM</span>
          <span>ONE CONNECTED WORKSPACE · MANY USEFUL SURFACES</span>
        </div>
        <div className="landing-intro-grid">
          <div>
            <h2 id="ecosystem-heading">
              From idea <em>to impact.</em>
            </h2>
          </div>
          <p className="landing-copy-large">
            A website, internal system, customer conversation and campaign should make sense as parts of the same
            business. We connect the pieces around the way your team actually works.
          </p>
        </div>
        <LargeDashboard />
      </div>
    </section>
  );
}

function StatsStrip() {
  return (
    <section className="cx-stats" aria-label="Cenexa at a glance">
      <div className="cx-container cx-stats__inner">
        <div>
          <strong>11</strong>
          <span>markets in the brief</span>
        </div>
        <div>
          <strong>6</strong>
          <span>connected capabilities</span>
        </div>
        <div>
          <strong>5</strong>
          <span>steps in the process</span>
        </div>
        <div>
          <strong>0</strong>
          <span>invented proof points</span>
        </div>
      </div>
    </section>
  );
}

function LargeDashboard({ variant = "overview" }: { variant?: "overview" | "application" }) {
  return (
    <div className={`landing-dashboard landing-dashboard--${variant}`}>
      {/* Explicit Demonstration Label Banner */}
      <div className="landing-dashboard__demo-banner">
        <span className="landing-dashboard__demo-banner-tag">
          <span className="landing-dashboard__demo-banner-dot" />
          Product Demonstration · Illustrative Agency Workspace
        </span>
        <span className="landing-dashboard__demo-banner-sub">Sample Mock Figures</span>
      </div>

      <div className="landing-dashboard__chrome">
        <span />
        <span />
        <span />
        <strong>{variant === "application" ? "Operations / Overview" : "Cenexa / Workspace"}</strong>
        <i>•••</i>
      </div>
      <div className="landing-dashboard__body">
        <aside>
          <b>CS</b>
          <span className="is-active">Overview</span>
          <span>Orders</span>
          <span>Customers</span>
          <span>Reports</span>
        </aside>
        <div className="landing-dashboard__content">
          <div className="landing-dashboard__head">
            <div>
              <small>{variant === "application" ? "Category showcase · web application" : "Workspace"}</small>
              <h3>{variant === "application" ? "A product people can enter and understand." : "Good morning, Maya"}</h3>
            </div>
            <span>Live</span>
          </div>
          <div className="landing-stat-grid">
            <div>
              <small>Orders</small>
              <strong>1,284</strong>
            </div>
            <div>
              <small>Revenue</small>
              <strong>₹2.4L</strong>
            </div>
            <div>
              <small>Open tasks</small>
              <strong>18</strong>
            </div>
          </div>
          <div className="landing-chart">
            {[22, 34, 28, 47, 43, 62, 53, 79, 69, 88].map((height, i) => (
              <i key={i} style={{ height: `${height}%` }} />
            ))}
          </div>
          <div className="landing-dashboard__rows">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
      <div className="landing-dashboard__caption">
        <Check size={14} /> Product Demonstration · Illustrative workspace showcasing connected client &amp; agency operations with mock data
      </div>
    </div>
  );
}
