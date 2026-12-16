import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowRight, BriefcaseBusiness, GraduationCap, Mail, MessageCircle } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta } from "@/components/site-primitives";
import { InternshipApplicationForm } from "@/components/public/internship-application-form";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";
import { buildWhatsAppUrl, configuredWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Careers & Internships | Cenexa Systems",
  description: "Job openings and internship applications at Cenexa Systems.",
};

export default async function CareersPage() {
  const settings = await getWebsitePublicSettings();
  const companyEmail = settings.officialContactEmail || COMPANY_PUBLIC_EMAIL;
  const jobFormUrl = settings.careersJobFormUrl;
  const whatsappNumber = configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber);
  const whatsappUrl = buildWhatsAppUrl(
    "Hello Cenexa Systems, I would like to ask about internship opportunities.\nPlease share the available domains and application details.",
    whatsappNumber
  );

  return (
    <CorporatePage>
      <main>
        <section className="overflow-hidden bg-[#edf4ff] px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
          <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-[1.02fr_.98fr] lg:gap-12">
            <div className="py-2">
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-blue-700">Careers at Cenexa</p>
              <h1 className="mt-4 max-w-xl text-4xl font-bold leading-tight tracking-tight text-[#142d50] sm:text-5xl">
                Build real projects. Grow your career.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                Start your professional journey with hands-on experience in technology, software development and digital marketing at Cenexa Systems.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#internship-opportunities"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#175cff] px-5 font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  Explore internships <ArrowDown size={17} aria-hidden="true" />
                </a>
                <a
                  href={`mailto:${encodeURIComponent(companyEmail)}?subject=${encodeURIComponent("Career enquiry — Cenexa Systems")}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white/80 px-5 font-semibold text-[#17365e] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <BriefcaseBusiness size={17} aria-hidden="true" />
                  Career enquiry
                </a>
              </div>
            </div>
            <div className="relative mx-auto flex w-full max-w-[560px] items-center justify-center">
              <Image
                src="/images/hero/careers-workspace.webp"
                alt="Career learning workspace dashboard with project board, code preview, and learning tracks"
                width={1024}
                height={768}
                priority
                sizes="(max-width: 767px) 100vw, 48vw"
                className="relative h-auto w-full rounded-[18px] object-contain"
              />
            </div>
          </div>
        </section>

        <section id="internship-opportunities" className="cx-content-section cx-container scroll-mt-24">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
            {/* Full-time Careers Card */}
            <div className="cx-careers-panel content-start !p-6 sm:!p-9">
              <BriefcaseBusiness size={28} />
              <h2>Full-Time Positions</h2>
              <p>
                Join our engineering or growth marketing divisions. Applicants must submit their details, portfolio, and
                attach their resume via our dedicated application form.
              </p>
              {jobFormUrl ? (
                <a
                  href={jobFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cx-button cx-button--primary w-fit"
                >
                  Open Job Application Form <ArrowRight size={15} />
                </a>
              ) : (
                <div className="space-y-3">
                  <a
                    href={`mailto:${encodeURIComponent(companyEmail)}?subject=${encodeURIComponent("Job Application - Cenexa Systems")}`}
                    className="cx-button cx-button--primary w-fit"
                  >
                    <Mail size={15} />
                    Email Resume to {companyEmail}
                  </a>
                  <p className="text-[11px] text-slate-500">
                    Google Form intake can be connected directly via Admin Website Settings.
                  </p>
                </div>
              )}
            </div>

            {/* Student & Graduate Internship Card */}
            <div className="cx-careers-panel content-start !p-6 sm:!p-9">
              <GraduationCap size={28} />
              <h2>Internship Program</h2>
              <p>
                Gain hands-on client project experience across Full Stack Web Development, Meta Ads Management, or AI
                Automation. Fill out your details and attach your resume.
              </p>
              <div className="space-y-4">
                <InternshipApplicationForm whatsappNumber={whatsappNumber} />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cx-button cx-button--outline w-fit"
                >
                  <MessageCircle size={15} />
                  Inquire via WhatsApp (+91 9994981576)
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="cx-container">
          <ConsultationCta title="Interested in partnering or working with Cenexa?" />
        </div>
      </main>
    </CorporatePage>
  );
}
