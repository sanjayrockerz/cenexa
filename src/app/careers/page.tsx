import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowRight } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta } from "@/components/site-primitives";
import { CareerApplicationExperience } from "@/components/public/career-application-experience";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";
import { buildWhatsAppUrl, configuredWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Careers & Internships | Cenexa Systems",
  description: "Explore internship tracks and apply to Cenexa Systems.",
};

export default async function CareersPage() {
  const settings = await getWebsitePublicSettings();
  const companyEmail = settings.officialContactEmail || COMPANY_PUBLIC_EMAIL;
  const jobFormUrl = settings.careersJobFormUrl;
  const whatsappNumber = configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber);
  const whatsappUrl = buildWhatsAppUrl(
    "Hello Cenexa Systems, I would like to ask about internship opportunities. Please share the available domains and application details.",
    whatsappNumber,
  );

  return (
    <CorporatePage>
      <div className="career-page">
        <section className="career-hero">
          <div className="career-hero__inner">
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
            <div className="career-hero__visual">
              <Image
                src="/images/hero/careers-teamwork.jpg"
                alt="Editorial stock photo of a team collaborating around a whiteboard in a bright office"
                width={1400}
                height={933}
                priority
                sizes="(max-width: 767px) 100vw, (max-width: 1200px) 48vw, 560px"
              />
              <p>Editorial photo · Unsplash</p>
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
