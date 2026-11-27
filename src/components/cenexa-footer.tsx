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
      <div className="cx-container py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          {/* Col 1: Brand & WhatsApp */}
          <div className="space-y-4">
            <Link className="inline-block" href="/" aria-label="Cenexa Systems home">
              <Logo invert />
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
              Websites, software, AI and digital marketing for growing businesses worldwide.
            </p>
            <div className="pt-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                WhatsApp: +91 99949 81576
              </a>
            </div>
          </div>

          {/* Col 2: Services */}
          <div>
            <h3 className="text-sm font-bold text-white mb-4">Services</h3>
            <nav className="flex flex-col space-y-2.5" aria-label="Footer services">
              {footerServices.map((service) => (
                <Link
                  key={service.href}
                  href={service.href}
                  className="text-sm text-slate-400 hover:text-white transition-colors"
                >
                  {service.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Col 3: Company */}
          <div>
            <h3 className="text-sm font-bold text-white mb-4">Company</h3>
            <nav className="flex flex-col space-y-2.5" aria-label="Footer company">
              {footerCompany.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-sm text-slate-400 hover:text-white transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Col 4: Global Presence */}
          <div>
            <h3 className="text-sm font-bold text-white mb-4">Global Presence</h3>
            <div className="space-y-2.5" aria-label="Markets served">
              {globalPresenceGroups.map((group) => (
                <p key={group} className="text-sm text-slate-400">
                  {group}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* Divider and Bottom Legal & Copyright Bar */}
        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>© 2026 Cenexa Systems. All rights reserved.</span>
          <nav className="flex items-center gap-4 sm:gap-6" aria-label="Legal">
            <Link href="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Policy
            </Link>
            <span className="text-slate-700">·</span>
            <Link href="/terms" className="hover:text-slate-300 transition-colors">
              Terms of Use
            </Link>
            <span className="text-slate-700">·</span>
            <Link href="/cookies" className="hover:text-slate-300 transition-colors">
              Cookies
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
