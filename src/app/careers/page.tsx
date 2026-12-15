import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowRight, BriefcaseBusiness, Mail } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { InternshipApplicationForm } from "@/components/public/internship-application-form";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";
import { configuredWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Careers & Internships | Cenexa Systems",
  description: "Explore technology, software development and digital marketing internship tracks at Cenexa Systems.",
};

export default async function CareersPage() {
  const settings = await getWebsitePublicSettings();
  const companyEmail = settings.officialContactEmail || COMPANY_PUBLIC_EMAIL;
  const whatsappNumber = configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber);

  return (
    <CorporatePage>
      <main>
        <section className="overflow-hidden bg-[#edf4ff] px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
          <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-[1.02fr_.98fr] lg:gap-12">
            <div className="py-2">
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-blue-700">Careers at Cenexa</p>
              <h1 className="mt-4 max-w-xl text-4xl font-bold leading-tight tracking-tight text-[#142d50] sm:text-5xl">Build real projects. Grow your career.</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">Start your professional journey with hands-on experience in technology, software development and digital marketing at Cenexa Systems.</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a href="#internship-opportunities" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#175cff] px-5 font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Explore internships <ArrowDown size={17} aria-hidden="true" /></a>
                <a href={`mailto:${encodeURIComponent(companyEmail)}?subject=${encodeURIComponent("Career enquiry — Cenexa Systems")}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white/80 px-5 font-semibold text-[#17365e] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"><BriefcaseBusiness size={17} aria-hidden="true" />Career enquiry</a>
              </div>
            </div>
            <div className="relative mx-auto flex w-full max-w-[560px] items-center justify-center">
              <div className="pointer-events-none absolute inset-8 rounded-full bg-blue-200/40 blur-3xl" aria-hidden="true" />
              <Image src="/images/illustrations/services/website-development.webp" alt="A responsive website and mobile interface representing hands-on software development work" width={1200} height={800} priority sizes="(max-width: 767px) 100vw, 48vw" className="relative h-auto w-full object-contain drop-shadow-[0_22px_35px_rgba(34,78,143,.12)]" />
            </div>
          </div>
        </section>

        <InternshipApplicationForm whatsappNumber={whatsappNumber} />

        <section className="px-5 pb-12 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div><p className="font-semibold text-[#0B1F40]">Looking for a full-time opportunity?</p><p className="mt-1 text-sm text-slate-600">Contact us to ask about current openings. We only advertise positions that have been confirmed.</p></div>
            <a href={`mailto:${encodeURIComponent(companyEmail)}?subject=${encodeURIComponent("Career enquiry — Cenexa Systems")}`} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"><Mail size={16} aria-hidden="true" />Email the team <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
        </section>
      </main>
    </CorporatePage>
  );
}
