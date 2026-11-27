import type { Metadata } from "next";
import { Mail, Phone, MessageSquare } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationForm } from "@/components/consultation-form";

export const metadata: Metadata = {
  title: "Contact Cenexa Systems — Request a Free Consultation",
  description:
    "Let us build something great together. Tell us about your business, software or marketing needs to request a free consultation.",
};

export default function ContactPage() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent(
      "Hello Cenexa Systems, I would like to discuss my project requirements."
    );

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
                    href="mailto:contact@cenexasystems.com"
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
                        contact@cenexasystems.com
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
