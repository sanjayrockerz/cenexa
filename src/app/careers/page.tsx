import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowRight } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";
import { CareerApplicationExperience } from "@/components/public/career-application-experience";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";
import { buildWhatsAppUrl, DEFAULT_WHATSAPP_NUMBER } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Careers & Internships | Cenexa Systems",
  description: "Explore internship tracks and apply to Cenexa Systems.",
};

export default async function CareersPage() {
  const settings = await getWebsitePublicSettings();
  const companyEmail = settings.officialContactEmail || COMPANY_PUBLIC_EMAIL;
  const jobFormUrl = settings.careersJobFormUrl;
  const whatsappNumber = DEFAULT_WHATSAPP_NUMBER;
  const whatsappUrl = buildWhatsAppUrl(
    "Hello Cenexa Systems, I would like to ask about internship opportunities. Please share the available domains and application details.",
    whatsappNumber,
  );

  return (
    <CorporatePage>
      <div className="career-page">
        <section className="career-hero">
          <div className="career-hero__inner career-hero__inner--3d">
            <div className="career-hero__copy">
              <p className="career-eyebrow">Careers at Cenexa</p>
              <h1>Build real projects. Grow your career.</h1>
              <p className="career-hero__description">
                Build practical skills through hands-on work in software development, automation and digital marketing.
              </p>
              <div className="career-hero__actions">
                <a href="#internship-opportunities" className="career-button career-button--primary">
                  Explore internships <ArrowDown size={16} aria-hidden="true" />
                </a>
                <a href={`mailto:${encodeURIComponent(companyEmail)}?subject=${encodeURIComponent("Career enquiry — Cenexa Systems")}`} className="career-button career-button--secondary">
                  Career enquiry <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="career-hero__visual career-hero__visual--3d">
              <Image
                src={pageHeroVisuals.careers.src}
                alt={pageHeroVisuals.careers.alt}
                width={pageHeroVisuals.careers.width ?? 1536}
                height={pageHeroVisuals.careers.height ?? 1024}
                priority
                sizes="(max-width: 1100px) min(92vw, 720px), (max-width: 1399px) 47vw, 680px"
              />
            </div>
          </div>
        </section>

        <CareerApplicationExperience
          whatsappNumber={whatsappNumber}
          whatsappUrl={whatsappUrl}
          companyEmail={companyEmail}
          jobFormUrl={jobFormUrl}
        />

        <div className="career-consultation">
          <ConsultationCta title="Interested in partnering or working with Cenexa?" />
        </div>
      </div>
    </CorporatePage>
  );
}
