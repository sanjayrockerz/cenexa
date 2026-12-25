import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, ChevronRight, Globe2, ShieldCheck } from "lucide-react";
import type { ServiceHeroVisual } from "@/data/visual-assets";
import { IndustriesHeroVisual } from "./industries-hero-visual";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="cx-breadcrumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      {items.map((item) => (
        <span key={item.label}>
          <ChevronRight size={13} aria-hidden="true" />
          {item.href ? (
            <Link href={item.href}>{item.label}</Link>
          ) : (
            <span aria-current="page">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  tone = "blue",
  visual,
  visualMode,
  serviceLinks,
  breadcrumbItems,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: React.ReactNode;
  tone?: "blue" | "dark";
  visual?: ServiceHeroVisual;
  visualMode?: "industries";
  serviceLinks?: readonly { slug: string; number: string; title: string }[];
  breadcrumbItems?: { label: string; href?: string }[];
}) {
  return (
    <section className={`cx-page-hero cx-page-hero--${tone}`}>
      <div className="cx-container">
        <Breadcrumbs items={breadcrumbItems ?? [{ label: eyebrow }]} />
        <div className={`cx-page-hero__grid${visual?.variant ? ` cx-page-hero__grid--${visual.variant}` : ""}`}>
          <div>
            <p className="cx-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p className="cx-page-hero__description">{description}</p>
            {children && <div className="cx-page-hero__actions">{children}</div>}
          </div>
          <div className={`cx-page-hero__art${visual ? " cx-page-hero__art--illustrated" : ""}${visual?.variant ? ` cx-page-hero__art--${visual.variant}` : ""}${visualMode ? " cx-page-hero__art--native" : ""}${serviceLinks ? " cx-page-hero__art--services" : ""}`}>
            {visualMode === "industries" ? (
              <IndustriesHeroVisual />
            ) : visual ? (
              <Image
                src={visual.src}
                alt={visual.alt}
                width={visual.width ?? 1024}
                height={visual.height ?? 768}
                priority
                sizes={visual?.variant === "website-development-3d" ? "(max-width: 1100px) min(92vw, 720px), (max-width: 1399px) 47vw, 680px" : "(max-width: 767px) 92vw, (max-width: 1199px) 46vw, 560px"}
                className="cx-page-hero__illustration"
              />
            ) : (
              <>
                <span className="cx-page-hero__orb" aria-hidden="true" />
                <span className="cx-page-hero__line cx-page-hero__line--one" aria-hidden="true" />
                <span className="cx-page-hero__line cx-page-hero__line--two" aria-hidden="true" />
              </>
            )}
            {serviceLinks && (
              <nav className="cx-page-hero__service-links" aria-label="Explore Cenexa services">
                {serviceLinks.map((service) => (
                  <Link key={service.slug} href={`/services/${service.slug}`} className="cx-page-hero__service-link">
                    <span>{service.number}</span>
                    <strong>{service.title.replace(" for Industry", "")}</strong>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                ))}
              </nav>
            )}
            {!visualMode && !visual && <span className="cx-page-hero__badge">
              <Globe2 size={18} /> {serviceLinks ? "Six connected services" : "Built for connected growth"}
            </span>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={`cx-section-heading-large cx-section-heading-large--${align}`}>
      {eyebrow && <p className="cx-eyebrow">{eyebrow}</p>}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ConsultationCta({
  eyebrow = "START A CONVERSATION",
  title = "Have a project in mind? Let's build it together.",
  description = "Tell us what you're building, improving or automating. We'll help you find the right next step.",
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
}) {
  return (
    <section className="cx-cta-band" aria-label="Call to action">
      <div className="cx-cta-band__content">
        <span className="cx-cta-band__eyebrow">{eyebrow}</span>
        <h2 className="cx-cta-band__heading">{title}</h2>
        <p className="cx-cta-band__description">{description}</p>
      </div>
      <div className="cx-cta-band__actions">
        <Link href="/contact" className="cx-cta-btn cx-cta-btn--primary">
          Get a Free Consultation <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}

export function TrustNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="cx-trust-note">
      <ShieldCheck size={17} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function ServiceFeatureGrid({ features }: { features: string[] }) {
  return (
    <div className="cx-feature-grid">
      {features.map((feature) => (
        <div key={feature} className="cx-feature">
          <span>
            <Check size={15} />
          </span>
          <p>{feature}</p>
        </div>
      ))}
    </div>
  );
}

// Deprecated stub kept for backwards-compatibility without exposing developer internal labels
export function MissingContent({
  title,
  description,
}: {
  title?: string;
  description?: string;
}) {
  return null;
}

export function BackToTop() {
  return (
    <a className="cx-back-top" href="#top" aria-label="Back to top">
      ↑
    </a>
  );
}
