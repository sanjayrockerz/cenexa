import Link from "next/link";
import { ArrowRight, Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import { markets, services } from "@/data/site";
import { Logo } from "./ui";

export function CenexaFooter() {
  return <footer className="corporate-footer" data-reference-section="09">
    <div className="cx-container corporate-footer__main">
      <div className="corporate-footer__brand"><Link className="corporate-brand" href="/" aria-label="Cenexa Systems home"><Logo invert /></Link><p>We build websites, custom software, billing systems,<br className="desktop-break" /> AI automation, WhatsApp chatbots and digital marketing<br className="desktop-break" /> for businesses across 11 markets worldwide.</p></div>
      <div><h2>Services</h2><nav aria-label="Footer services">{services.map(service => <Link key={service.slug} href={`/services/${service.slug}`}>{service.title.replace(" for Industry", "")}</Link>)}</nav></div>
      <div><h2>Company</h2><nav aria-label="Footer company">{[["About Us", "/about"], ["Industries", "/industries"], ["Portfolio", "/portfolio"], ["Our Process", "/process"], ["Careers & Internships", "/careers"], ["Global Presence", "/global-presence"], ["Contact", "/contact"]].map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav></div>
      <div><h2>Markets</h2><nav className="corporate-footer__markets" aria-label="Markets served">{markets.map(market => <Link key={market} href={`/global-presence?market=${encodeURIComponent(market)}`}>{market}</Link>)}</nav></div>
      <div><h2>Follow Us</h2><div className="corporate-footer__socials">{[[Facebook, "Facebook"], [Instagram, "Instagram"], [Linkedin, "LinkedIn"], [Youtube, "YouTube"]].map(([Icon, name]) => { const SocialIcon = Icon as typeof Facebook; return <span key={name as string} aria-label={`${name}: link not yet supplied`} title={`${name}: link not yet supplied`}><SocialIcon size={17} /></span>; })}</div><p className="corporate-footer__note">Social links coming soon</p></div>
      <div className="corporate-footer__newsletter"><h2>Newsletter</h2><p>Get updates and insights.</p><div className="corporate-newsletter-placeholder" aria-label="Newsletter subscription not yet available"><span>Subscriptions coming soon</span><ArrowRight size={15} aria-hidden="true" /></div></div>
    </div>
    <div className="corporate-footer__bottom"><div className="cx-container"><span>© 2026 Cenexa Systems. All rights reserved.</span><nav aria-label="Legal"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/cookies">Cookies</Link></nav><span>Designed for a global future.</span></div></div>
  </footer>;
}
