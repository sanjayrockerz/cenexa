import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { markets, services } from "@/data/site";
import { Logo } from "./ui";

export function CenexaFooter() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hello Cenexa Systems, I would like to inquire about your services.");

  return (
    <footer className="corporate-footer bg-[#0b1f3a] text-slate-300 border-t border-slate-800" data-reference-section="09">
      <div className="cx-container py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand & Mission column (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <Link className="inline-block" href="/" aria-label="Cenexa Systems home">
              <Logo invert />
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              We build websites, custom software, billing systems, AI automation, WhatsApp chatbots, and digital marketing
              systems for businesses across 11 markets worldwide.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2.5 text-sm text-slate-300">
                <Mail size={15} className="text-[#175cff]" />
                <a href="mailto:contact@cenexasystems.com" className="hover:text-white transition-colors">
                  contact@cenexasystems.com
                </a>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-300">
                <MessageCircle size={15} className="text-[#25d366]" />
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                  WhatsApp: +91 9994981576
                </a>
              </div>
            </div>
          </div>

          {/* Services Column (3 cols) */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold tracking-wider text-white uppercase mb-4 font-mono">Services</h3>
            <nav className="flex flex-col space-y-2.5" aria-label="Footer services">
              {services.map((service) => (
                <Link
                  key={service.slug}
                  href={`/services/${service.slug}`}
                  className="text-sm text-slate-400 hover:text-white transition-colors"
                >
                  {service.title.replace(" for Industry", "")}
                </Link>
              ))}
            </nav>
          </div>

          {/* Company Column (2 cols) */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-bold tracking-wider text-white uppercase mb-4 font-mono">Company</h3>
            <nav className="flex flex-col space-y-2.5" aria-label="Footer company">
              {[
                ["About Us", "/about"],
                ["Industries", "/industries"],
                ["Portfolio", "/portfolio"],
                ["Our Process", "/process"],
                ["Careers & Internships", "/careers"],
                ["Global Presence", "/global-presence"],
                ["Contact", "/contact"],
              ].map(([label, href]) => (
                <Link key={href} href={href} className="text-sm text-slate-400 hover:text-white transition-colors">
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Markets Column (3 cols) */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold tracking-wider text-white uppercase mb-4 font-mono">Global Presence</h3>
            <div className="flex flex-wrap gap-1.5" aria-label="Markets served">
              {markets.map((market) => (
                <Link
                  key={market}
                  href={`/global-presence?market=${encodeURIComponent(market)}`}
                  className="px-2.5 py-1 text-xs rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                >
                  {market}
                </Link>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-4 leading-relaxed">
              Serving cross-border enterprises with high availability and localized regulatory compliance.
            </p>
          </div>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>© 2026 Cenexa Systems. All rights reserved.</span>
          <nav className="flex items-center gap-6" aria-label="Legal">
            <Link href="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-300 transition-colors">
              Terms of Service
            </Link>
            <Link href="/cookies" className="hover:text-slate-300 transition-colors">
              Cookies
            </Link>
          </nav>
          <span className="text-slate-600 font-mono">Designed for a global future.</span>
        </div>
      </div>
    </footer>
  );
}
