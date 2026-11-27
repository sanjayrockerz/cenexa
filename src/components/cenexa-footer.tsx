import Link from "next/link";
import { Logo } from "./ui";

const footerServices = [
  { label: "Website Development", href: "/services/website-development" },
  { label: "Custom Software", href: "/services/custom-software" },
  { label: "Billing Software", href: "/services/billing-software" },
  { label: "AI Automation", href: "/services/ai-automation" },
  { label: "WhatsApp Chatbot", href: "/services/whatsapp-chatbot" },
  { label: "Digital Marketing", href: "/services/digital-marketing" },
];

const footerCompany = [
  { label: "About Us", href: "/about" },
  { label: "Industries", href: "/industries" },
  { label: "Portfolio", href: "/portfolio" },
  { label: "Our Process", href: "/process" },
  { label: "Careers & Internships", href: "/careers" },
  { label: "Contact", href: "/contact" },
];

const globalPresenceGroups = [
  "Singapore · Malaysia",
  "Thailand · Sri Lanka",
  "USA · Canada",
  "UAE · Kuwait · Qatar",
  "Africa · Australia",
];

export function CenexaFooter() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hello Cenexa Systems, I would like to inquire about your services.");

  return (
    <footer className="corporate-footer bg-[#071529] text-slate-300 border-t border-slate-800/80" data-reference-section="09">
      <div className="cx-container py-12 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Col 1: Brand & WhatsApp */}
          <div className="space-y-4">
            <Link className="inline-block" href="/" aria-label="Cenexa Systems home">
              <Logo invert />
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xs">
              Websites, software, AI and digital marketing for growing businesses worldwide.
            </p>
            <div className="pt-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-slate-200 hover:text-white transition-colors"
              >
                WhatsApp: +91 99949 81576
              </a>
            </div>
          </div>

          {/* Col 2: Services */}
          <div>
            <h3 className="text-[15px] font-semibold text-white mb-4">Services</h3>
            <div className="flex flex-col space-y-3.5" aria-label="Footer services">
              {footerServices.map((service) => (
                <Link
                  key={service.href}
                  href={service.href}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {service.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Col 3: Company */}
          <div>
            <h3 className="text-[15px] font-semibold text-white mb-4">Company</h3>
            <div className="flex flex-col space-y-3.5" aria-label="Footer company">
              {footerCompany.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Col 4: Global Presence */}
          <div>
            <h3 className="text-[15px] font-semibold text-white mb-4">Global Presence</h3>
            <div className="space-y-3" aria-label="Markets served">
              {globalPresenceGroups.map((group) => (
                <p key={group} className="text-sm text-slate-300">
                  {group}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* Mandatory legal bar: Copyright on left, all 3 legal links on a single horizontal row on desktop */}
        <div className="footer-legal mt-12">
          <span className="footer-copyright">© 2026 Cenexa Systems. All rights reserved.</span>
          <div className="footer-legal-links" role="navigation" aria-label="Legal">
            <Link href="/privacy">Privacy Policy</Link>
            <span className="footer-dot" aria-hidden="true">·</span>
            <Link href="/terms">Terms of Use</Link>
            <span className="footer-dot" aria-hidden="true">·</span>
            <Link href="/cookies">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
