import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Globe2, MessageCircle, ShieldCheck } from "lucide-react";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return <nav className="cx-breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link>{items.map((item) => <span key={item.label}><ChevronRight size={13} aria-hidden="true" />{item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</span>)}</nav>;
}

export function PageHero({ eyebrow, title, description, children, tone = "blue" }: { eyebrow: string; title: string; description: string; children?: React.ReactNode; tone?: "blue" | "dark" }) {
  return <section className={`cx-page-hero cx-page-hero--${tone}`}><div className="cx-container"><Breadcrumbs items={[{ label: eyebrow }]} /><div className="cx-page-hero__grid"><div><p className="cx-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="cx-page-hero__description">{description}</p>{children && <div className="cx-page-hero__actions">{children}</div>}</div><div className="cx-page-hero__art" aria-hidden="true"><span className="cx-page-hero__orb" /><span className="cx-page-hero__line cx-page-hero__line--one" /><span className="cx-page-hero__line cx-page-hero__line--two" /><span className="cx-page-hero__badge"><Globe2 size={18} /> Built for connected growth</span></div></div></div></section>;
}

export function SectionHeading({ eyebrow, title, description, align = "left" }: { eyebrow?: string; title: string; description?: string; align?: "left" | "center" }) {
  return <div className={`cx-section-heading-large cx-section-heading-large--${align}`}>{eyebrow && <p className="cx-eyebrow">{eyebrow}</p>}<h2>{title}</h2>{description && <p>{description}</p>}</div>;
}

export function ConsultationCta({ title = "Ready to make the next move?", description = "Tell us what you are building, improving or automating. We will help you find the clearest next step." }: { title?: string; description?: string }) {
  return <section className="cx-cta-band"><div><p className="cx-eyebrow cx-eyebrow--light">Start a conversation</p><h2>{title}</h2><p>{description}</p></div><div className="cx-cta-band__actions"><Link href="/contact" className="cx-button cx-button--light">Get a Free Consultation <ArrowRight size={15} /></Link><Link href="/services" className="cx-button cx-button--outline-light">Explore services</Link></div></section>;
}

export function TrustNote({ children }: { children: React.ReactNode }) {
  return <div className="cx-trust-note"><ShieldCheck size={17} aria-hidden="true" /><span>{children}</span></div>;
}

export function ServiceFeatureGrid({ features }: { features: string[] }) {
  return <div className="cx-feature-grid">{features.map((feature) => <div key={feature} className="cx-feature"><span><Check size={15} /></span><p>{feature}</p></div>)}</div>;
}

export function WhatsAppUnavailable() {
  return <div className="cx-blocked-note"><MessageCircle size={18} /><div><strong>WhatsApp action ready for confirmation</strong><p>The supplied number is 9994981576, but its country code has not been provided. We have not guessed an international destination.</p></div></div>;
}

export function MissingContent({ title, description }: { title: string; description: string }) {
  return <div className="cx-missing-content"><p className="cx-eyebrow">Client dependency</p><h3>{title}</h3><p>{description}</p></div>;
}

export function BackToTop() {
  return <a className="cx-back-top" href="#top" aria-label="Back to top">↑</a>;
}
