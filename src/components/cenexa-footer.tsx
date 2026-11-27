"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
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
  { label: "Global Presence", href: "/global-presence" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
];

const marketsWeServe = [
  "Singapore · Malaysia",
  "Thailand · Sri Lanka",
  "USA · Canada",
  "Africa · Australia",
  "UAE · Kuwait · Qatar",
];

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    url: "https://www.facebook.com/people/Cenexa-Systems/61592273705943/",
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    url: "https://www.instagram.com/cenexasystems?utm_source=ig_web_button_share_sheet&bqrl=ZDNlZDc0MzIxNw==",
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/in/cenexa-systems-b5153b3b9/",
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
      </svg>
    ),
  },
];

export function CenexaFooter() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hi Cenexa Systems, I would like to know more about your services.");

  const openCookiePreferences = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("open-cookie-preferences"));
    }
  };

  return (
    <footer className="corporate-footer bg-[#071529] text-slate-300 border-t border-slate-800/80" data-reference-section="09">
      <div className="cx-container py-12 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Col 1: Brand & Contact Info */}
          <div className="space-y-4">
            <Link className="inline-block" href="/" aria-label="Cenexa Systems home">
              <Logo invert />
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xs">
              Cenexa Systems. Websites, software, AI and digital marketing for growing businesses worldwide.
            </p>
            <div className="pt-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-emerald-400 transition-colors"
                aria-label="Direct WhatsApp message"
              >
                <MessageCircle size={16} className="text-emerald-400" />
                <span>WhatsApp: +91 99949 81576</span>
              </a>
            </div>

            {/* Official Social Media Links */}
            <div className="pt-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-2.5">
                Official Channels
              </span>
              <div className="flex items-center gap-2.5" aria-label="Social media links">
                {SOCIAL_LINKS.map((item) => (
                  <a
                    key={item.name}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full bg-slate-800/80 hover:bg-[#175cff] text-slate-300 hover:text-white flex items-center justify-center transition-all shadow-xs"
                    aria-label={`Follow Cenexa Systems on ${item.name}`}
                  >
                    {item.icon}
                  </a>
                ))}
              </div>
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

          {/* Col 4: Markets We Serve & Direct Consultation */}
          <div>
            <h3 className="text-[15px] font-semibold text-white mb-4">Markets we serve</h3>
            <div className="space-y-2.5 mb-6" aria-label="Markets served">
              {marketsWeServe.map((group) => (
                <p key={group} className="text-sm text-slate-300">
                  {group}
                </p>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-800/80">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-full bg-[#175cff] text-white hover:bg-[#073fd4] transition-all shadow-xs"
              >
                Get a Free Consultation <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>

        {/* Mandatory legal bar: Copyright on left, all legal links on a single horizontal row on desktop */}
        <div className="footer-legal mt-12">
          <span className="footer-copyright">© 2026 Cenexa Systems. All rights reserved.</span>
          <div className="footer-legal-links" role="navigation" aria-label="Legal">
            <Link href="/privacy">Privacy Policy</Link>
            <span className="footer-dot" aria-hidden="true">·</span>
            <Link href="/terms">Terms of Use</Link>
            <span className="footer-dot" aria-hidden="true">·</span>
            <Link href="/cookies">Cookies</Link>
            <span className="footer-dot" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={openCookiePreferences}
              className="text-slate-400 hover:text-white transition-colors focus:outline-none"
            >
              Cookie Settings
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
