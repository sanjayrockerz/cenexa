import Link from "next/link";
import { ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";
import { serviceDetails, type ServiceSlug } from "@/data/website-content";
import { serviceHeroVisuals } from "@/data/visual-assets";
import {
  BILLING_SOFTWARE_PROJECTS,
  CUSTOM_SOFTWARE_PROJECTS,
  WEBSITE_PORTFOLIO_PROJECTS,
  type ShowcaseProject,
} from "@/data/portfolio-projects";
import { ProjectShowcaseCard } from "@/components/portfolio/project-showcase-card";
import { InstagramReelsSection } from "./landing/instagram-reels";
import { ConsultationCta, PageHero, SectionHeading, ServiceFeatureGrid, TrustNote } from "./site-primitives";
import { CorporatePage } from "./corporate-page";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { buildWhatsAppUrl, configuredWhatsAppNumber, SERVICE_WHATSAPP_MESSAGES } from "@/lib/whatsapp";

const serviceShowcases: Partial<Record<ServiceSlug, { eyebrow: string; title: string; description: string; projects: ShowcaseProject[] }>> = {
  "website-development": {
    eyebrow: "Selected websites",
    title: "Our Website Projects",
    description: "Completed website projects for businesses across retail, food and home furnishings.",
    projects: WEBSITE_PORTFOLIO_PROJECTS,
  },
  "billing-software": {
    eyebrow: "Completed projects",
    title: "Proven Billing Software Solutions",
    description: "Explore billing systems built for real businesses across different industries.",
    projects: BILLING_SOFTWARE_PROJECTS,
  },
  "custom-software": {
    eyebrow: "Completed projects",
    title: "Custom Software in Action",
    description: "Purpose-built business software designed around real operational requirements.",
    projects: CUSTOM_SOFTWARE_PROJECTS,
  },
};

export async function ServicePage({ slug }: { slug: ServiceSlug }) {
  const service = serviceDetails[slug];
  const showcase = serviceShowcases[slug];
  const settings = await getWebsitePublicSettings();
  const whatsappUrl = buildWhatsAppUrl(SERVICE_WHATSAPP_MESSAGES[slug], configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber));
  return (
    <CorporatePage>
      <PageHero
        eyebrow={service.eyebrow}
        title={service.title}
        description={service.description}
        visual={serviceHeroVisuals[slug]}
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Talk about your project <ArrowRight size={15} />
        </Link>
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="cx-button cx-button--outline"><MessageCircle size={15} />Ask on WhatsApp</a>
      </PageHero>

      {showcase && (
        <section className="cx-content-section cx-content-section--soft" aria-label={showcase.title}>
          <div className="cx-container">
            <SectionHeading eyebrow={showcase.eyebrow} title={showcase.title} description={showcase.description} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {showcase.projects.map((project) => <ProjectShowcaseCard key={project.id} project={project} sizes="(max-width: 767px) 100vw, 50vw" />)}
            </div>
          </div>
        </section>
      )}

      <section className="cx-content-section cx-container">
        <div className="cx-two-column">
          <div>
            <p className="cx-eyebrow">Why it matters</p>
            <h2 className="cx-display-title">{service.benefit}</h2>
          </div>
          <TrustNote>Built around your business, with clear scope and regular reviews.</TrustNote>
        </div>
        <div className="cx-section-divider" />
        <SectionHeading
          eyebrow="What we can build"
          title="Capabilities that support the real work."
          description="The exact scope is shaped around your goals, team and existing tools."
        />
        <ServiceFeatureGrid features={[...service.features]} />
      </section>

      <section className="cx-content-section cx-content-section--soft">
        <div className="cx-container">
          <SectionHeading
            eyebrow="Delivery approach"
            title="A calm path from first conversation to useful launch."
          />
          <div className="cx-process-grid">
            {service.process.map((step, index) => (
              <article key={step}>
                <span>0{index + 1}</span>
                <CheckCircle2 size={18} />
                <h3>{step}</h3>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="cx-content-section cx-container">
        <div className="cx-related">
          <div>
            <p className="cx-eyebrow">Related routes</p>
            <h2 className="cx-display-title">Connect the next piece.</h2>
          </div>
          <div className="cx-related-links">
            <Link href="/industries">
              <span>See industries</span>
              <ArrowRight size={16} />
            </Link>
            <Link href="/process">
              <span>How we work</span>
              <ArrowRight size={16} />
            </Link>
            <Link href="/faq">
              <span>Read FAQs</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {slug === "digital-marketing" && <InstagramReelsSection placement="DIGITAL_MARKETING" />}

      <div className="cx-container">
        <ConsultationCta title={`Let’s shape your ${service.title.toLowerCase()} project.`} />
      </div>
    </CorporatePage>
  );
}
