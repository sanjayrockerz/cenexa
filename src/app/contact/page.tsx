import type { Metadata } from "next";
import { Mail, Phone, MessageSquare, MapPin, Building2 } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationForm } from "@/components/consultation-form";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { buildWhatsAppUrl, configuredWhatsAppNumber, GENERAL_PUBLIC_WHATSAPP_MESSAGE } from "@/lib/whatsapp";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Cenexa Systems — Request a Free Consultation",
  description:
    "Let us build something great together. Tell us about your business, software or marketing needs to request a free consultation.",
};

export default async function ContactPage() {
  const settings = await getWebsitePublicSettings();
  const companyEmail = settings.officialContactEmail || COMPANY_PUBLIC_EMAIL;
  const whatsappUrl = buildWhatsAppUrl(GENERAL_PUBLIC_WHATSAPP_MESSAGE, configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber));

  return (
    <CorporatePage>
      <div className="contact-page-wrapper">
        <div className="cx-container max-w-[1280px]">
          <div className="contact-layout-grid">
            {/* Left Column: Introduction & Contact Information (~40%) */}
            <div className="space-y-8">
              <div>
                <span className="cx-section-pill">LET&apos;S CONNECT</span>
                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#0B1F40] tracking-tight leading-[1.12] mt-3">
                  Let&apos;s build something{" "}
                  <span className="text-[#124BFF]">great together.</span>
                </h1>
                <p className="text-slate-600 text-sm sm:text-base mt-3.5 leading-relaxed max-w-lg">
                  Tell us about your business and what you are looking to achieve.
                  We&apos;ll help you find the right technology and marketing solutions.
                </p>
              </div>

              {/* Get in touch section */}
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#0B1F40] mb-3.5">
                  Get in touch
                </h2>
                <div className="space-y-3">
                  {/* Email Card */}
                  <a
                    href={`mailto:${companyEmail}`}
                    className="contact-card-box group"
                    aria-label="Send email to Cenexa Systems"
                  >
                    <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100 group-hover:bg-purple-100 transition-colors">
                      <Mail size={18} />
                    </div>
                    <div>
                      <strong className="block text-xs font-bold text-[#0B1F40] group-hover:text-[#124BFF] transition-colors">
                        Email us
                      </strong>
                      <span className="text-xs text-slate-500">
                        {companyEmail}
                      </span>
                    </div>
                  </a>

                  {/* Phone Card */}
                  <a
                    href="tel:+919994981576"
                    className="contact-card-box group"
                    aria-label="Call Cenexa Systems"
                  >
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100 group-hover:bg-rose-100 transition-colors">
                      <Phone size={18} />
                    </div>
                    <div>
                      <strong className="block text-xs font-bold text-[#0B1F40] group-hover:text-[#124BFF] transition-colors">
                        Call us
                      </strong>
                      <span className="text-xs text-slate-500">
                        +91 99949 81576
                      </span>
                    </div>
                  </a>

                  {/* WhatsApp Card */}
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-card-box group"
                    aria-label="Chat with Cenexa Systems on WhatsApp"
                  >
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100 group-hover:bg-emerald-100 transition-colors">
                      <MessageSquare size={18} />
                    </div>
                    <div>
                      <strong className="block text-xs font-bold text-[#0B1F40] group-hover:text-emerald-600 transition-colors">
                        Chat on WhatsApp
                      </strong>
                      <span className="text-xs text-slate-500">
                        Discuss your requirements
                      </span>
                    </div>
                  </a>

                  {/* Office Locations Box */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-[11px] font-bold text-[#0B1F40] uppercase tracking-wider flex items-center gap-1.5">
                        <Building2 size={13} className="text-[#124BFF]" /> Registered Offices
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">Est. 2019</span>
                    </div>
                    
                    <div className="space-y-2 text-xs">
                      <div className="flex items-start gap-2">
                        <MapPin size={14} className="text-[#124BFF] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-slate-800 block text-[11px]">1st / Main Office (Headquarters):</strong>
                          <p className="text-slate-600 text-[11px]">No. 24/25, Anna Street, Madhavaram, Chennai - 600060, Tamil Nadu</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 pt-1 border-t border-slate-50">
                        <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-slate-700 block text-[11px]">Secondary Office:</strong>
                          <p className="text-slate-500 text-[11px]">Mahalakshmi Nagar, GNT Road, Red Hills, Naravarikuppam, Tamil Nadu - 600052</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* What happens next? Section */}
              <div className="bg-blue-50/70 border border-blue-100/90 rounded-2xl p-5 sm:p-6 shadow-xs">
                <h3 className="text-sm font-bold text-[#0B1F40] mb-3">
                  What happens next?
                </h3>
                <ul className="space-y-2 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#124BFF] shrink-0" />
                    <span>We understand your requirements.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#124BFF] shrink-0" />
                    <span>We discuss suitable solutions.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#124BFF] shrink-0" />
                    <span>We plan the next steps together.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Consultation Form Card (~60%) */}
            <div>
              <ConsultationForm />
            </div>
          </div>
        </div>
      </div>
    </CorporatePage>
  );
}
