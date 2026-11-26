import Link from "next/link";
import { ArrowDownRight, ArrowRight, Check } from "lucide-react";
import { markets, processSteps } from "@/data/site";
import { CorporatePage } from "./corporate-page";
import { GlobalMarketsStrip, HeroSection, OurServicesSection } from "./landing/sections";

export function FullLanding() {
  return (
    <CorporatePage>
      <HeroSection />
      <OurServicesSection />
      <GlobalMarketsStrip />

      <section className="landing-intro-section cx-container">
        <div className="landing-section-label">
          <span>01 / 04</span>
          <span>One system · many useful surfaces</span>
        </div>
        <div className="landing-intro-grid">
          <div>
            <p className="landing-kicker">Cenexa ecosystem</p>
            <h2>
              From idea <em>to impact.</em>
            </h2>
          </div>
          <p className="landing-copy-large">
            A website, internal system, customer conversation and campaign should make sense as parts of the same business. We connect the pieces around the way your team actually works.
          </p>
        </div>
        <LargeDashboard />
      </section>

      <section className="landing-process-section">
        <div className="cx-container">
          <div className="landing-section-label">
            <span>02 / 04</span>
            <span>How we work</span>
          </div>
          <div className="landing-process-heading">
            <p className="landing-kicker">Built with care, not noise.</p>
            <h2>
              One clear process
              <br />
              <em>from first call to growth.</em>
            </h2>
          </div>
          <div className="landing-process-list">
            {processSteps.map(([title, copy], index) => (
              <Link href="/process" key={title}>
                <span>0{index + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{copy}</p>
                </div>
                <ArrowRight size={17} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-cta-section">
        <div className="cx-container">
          <div className="landing-section-label">
            <span>03 / 04</span>
            <span>Start something real</span>
          </div>
          <div className="landing-cta-grid">
            <div>
              <h2>
                What are you
                <br />
                building <em>next?</em>
              </h2>
              <p>
                Tell us what you are trying to build, improve or automate. We will help you find the clearest next step.
              </p>
              <div className="landing-actions">
                <Link href="/contact" className="landing-button landing-button--light">
                  Start a project <ArrowRight size={16} />
                </Link>
                <Link href="/portfolio" className="landing-button landing-button--outline">
                  See our work <ArrowDownRight size={16} />
                </Link>
              </div>
            </div>
            <div className="landing-cta-side">
              <span>Digital products</span>
              <span>Software</span>
              <span>Growth</span>
              <small>{markets.slice(0, 4).join(" · ")}</small>
            </div>
          </div>
        </div>
      </section>
    </CorporatePage>
  );
}

function LargeDashboard({ variant = "overview" }: { variant?: "overview" | "application" }) {
  return (
    <div className={`landing-dashboard landing-dashboard--${variant}`}>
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
        <Check size={14} /> One system / many useful surfaces
      </div>
    </div>
  );
}
