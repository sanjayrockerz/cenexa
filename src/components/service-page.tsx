import Link from "next/link";
import Image from "next/image";
import { Fragment } from "react";
import { ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";
import { services } from "@/data/site";
import { serviceDetails, type ServiceSlug } from "@/data/website-content";
import { secondaryServiceVisuals, serviceHeroVisuals } from "@/data/visual-assets";
import {
  AI_AUTOMATION_PROJECTS,
  BILLING_SOFTWARE_PROJECTS,
  CUSTOM_SOFTWARE_PROJECTS,
  WEBSITE_PORTFOLIO_PROJECTS,
  WHATSAPP_CHATBOT_PROJECTS,
  type ShowcaseProject,
} from "@/data/portfolio-projects";
import { ProjectShowcaseCard } from "@/components/portfolio/project-showcase-card";
import { InstagramReelsSection } from "./landing/instagram-reels";
import { ConsultationCta, PageHero, SectionHeading, ServiceFeatureGrid, TrustNote } from "./site-primitives";
import { CorporatePage } from "./corporate-page";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { buildWhatsAppUrl, configuredWhatsAppNumber, SERVICE_WHATSAPP_MESSAGES } from "@/lib/whatsapp";

type ShowcaseGroup = {
  eyebrow: string;
  title: string;
  description: string;
  layout: "two-col" | "three-col";
  soft?: boolean;
  projects: ShowcaseProject[];
};

const serviceShowcases: Partial<Record<ServiceSlug, ShowcaseGroup[]>> = {
  "website-development": [
    {
      eyebrow: "Selected websites",
      title: "Our Website Projects",
      description: "Completed website projects for businesses across retail, food and home furnishings.",
      layout: "three-col",
      soft: true,
      projects: WEBSITE_PORTFOLIO_PROJECTS,
    },
  ],
  "custom-billing-software": [
    {
      eyebrow: "Custom software",
      title: "Custom Software Projects",
      description: "Purpose-built business software designed around real operational requirements.",
      layout: "three-col",
      soft: true,
      projects: CUSTOM_SOFTWARE_PROJECTS,
    },
    {
      eyebrow: "Billing & POS software",
      title: "Billing Software Projects",
      description: "Explore billing, GST invoicing and inventory systems built for real businesses.",
      layout: "three-col",
      soft: false,
      projects: BILLING_SOFTWARE_PROJECTS,
    },
  ],
  "ai-automation-whatsapp-chatbots": [
    {
      eyebrow: "Workflow automation",
      title: "AI Automation",
      description: "Workflow automation, AI voice receptionists, call summaries and automated appointment reminders.",
      layout: "two-col",
      soft: false,
      projects: AI_AUTOMATION_PROJECTS,
    },
    {
      eyebrow: "Customer messaging",
      title: "WhatsApp Chatbots",
      description: "Customer enquiries, shared AI inbox, assistant rules and consent-based WhatsApp campaigns.",
      layout: "two-col",
      soft: true,
      projects: WHATSAPP_CHATBOT_PROJECTS,
    },
  ],
};

const splitCapabilities: Partial<Record<ServiceSlug, { title: string; featureIndexes: number[] }[]>> = {
  "custom-billing-software": [
    { title: "Custom Software capabilities", featureIndexes: [0, 3, 4] },
    { title: "Billing Software capabilities", featureIndexes: [1, 2, 5] },
  ],
  "ai-automation-whatsapp-chatbots": [
    { title: "AI Automation capabilities", featureIndexes: [0, 5] },
    { title: "WhatsApp Chatbot capabilities", featureIndexes: [1, 2, 3, 4] },
  ],
};

export async function ServicePage({ slug }: { slug: ServiceSlug }) {
  const service = serviceDetails[slug];
  const serviceMeta = services.find((item) => item.slug === slug);
  const showcaseGroups = serviceShowcases[slug] ?? [];
  const relatedServices = services.filter((item) => item.slug !== slug);
  const settings = await getWebsitePublicSettings();
  const whatsappUrl = buildWhatsAppUrl(SERVICE_WHATSAPP_MESSAGES[slug], configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber));
  return (
    <CorporatePage>
      <PageHero
        eyebrow={service.eyebrow}
        title={service.title}
        description={service.description}
        visual={serviceHeroVisuals[slug]}
        breadcrumbItems={[{ label: "Services", href: "/services" }, { label: serviceMeta?.title ?? service.title }]}
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Talk about your project <ArrowRight size={15} />
        </Link>
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="cx-button cx-button--outline"><MessageCircle size={15} />Ask on WhatsApp</a>
      </PageHero>

      {showcaseGroups.map((showcase, index) => (
        <Fragment key={showcase.title}>
        {index === 1 && slug === "custom-billing-software" && (
        <section className="cx-content-section cx-container" aria-label="Billing and inventory module overview">
          <div className="cx-two-column items-center">
            <div>
              <p className="cx-eyebrow">Connected operations &amp; GST billing</p>
              <h2 className="cx-display-title">One system for daily workflows, invoicing and stock.</h2>
              <p className="cx-body-large mt-4">
                Combine tailored industry software with reliable GST invoicing, receipt tracking, inventory alerts and multi-branch reporting without switching between disconnected tools.
              </p>
            </div>
            <div className="flex justify-center">
              <Image
                src={secondaryServiceVisuals.billingSoftware.src}
                alt={secondaryServiceVisuals.billingSoftware.alt}
                width={900}
                height={620}
                className="w-full max-w-[480px] h-auto object-contain"
              />
            </div>
          </div>
        </section>
        )}

        {index === 1 && slug === "ai-automation-whatsapp-chatbots" && (
        <section className="cx-content-section cx-content-section--soft" aria-label="WhatsApp chatbot and automated follow-ups">
          <div className="cx-container">
            <div className="cx-two-column items-center">
              <div className="flex justify-center">
                <Image
                  src={secondaryServiceVisuals.whatsappChatbot.src}
                  alt={secondaryServiceVisuals.whatsappChatbot.alt}
                  width={900}
                  height={620}
                  className="w-full max-w-[480px] h-auto object-contain"
                />
              </div>
              <div>
                <p className="cx-eyebrow">24/7 WhatsApp &amp; workflow automation</p>
                <h2 className="cx-display-title">From instant customer replies to automated follow-ups.</h2>
                <p className="cx-body-large mt-4">
                  Qualify leads, answer common questions, route enquiries, send automated reminders and hand off complex conversations to your team on WhatsApp with full visibility.
                </p>
              </div>
            </div>
          </div>
        </section>
        )}
        {splitCapabilities[slug]?.[index] && (
          <section className="cx-content-section cx-container" aria-label={splitCapabilities[slug]![index].title}>
            <SectionHeading title={splitCapabilities[slug]![index].title} description={index === 0 ? service.benefit : undefined} />
            <ServiceFeatureGrid features={service.features.filter((_, featureIndex) => splitCapabilities[slug]![index].featureIndexes.includes(featureIndex))} />
          </section>
        )}
        <section
          className={`cx-content-section${showcase.soft ? " cx-content-section--soft" : ""}`}
          aria-label={showcase.title}
        >
          <div className="cx-container">
            <SectionHeading eyebrow={showcase.eyebrow} title={showcase.title} description={showcase.description} />
            <div
              className={
                showcase.layout === "three-col"
                  ? "cx-showcase-grid cx-showcase-grid--three"
                  : "cx-showcase-grid cx-showcase-grid--two"
              }
            >
              {showcase.projects.map((project) => (
                <ProjectShowcaseCard
                  key={project.id}
                  project={project}
                  sizes={
                    showcase.layout === "three-col"
                      ? "(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                      : "(max-width: 767px) 100vw, 50vw"
                  }
                />
              ))}
            </div>
          </div>
        </section>
        </Fragment>
      ))}

      {!splitCapabilities[slug] && <section className="cx-content-section cx-container">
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
      </section>}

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
            {relatedServices.map((item) => (
              <Link key={item.slug} href={`/services/${item.slug}`}>
                <span>{item.title}</span>
                <ArrowRight size={16} />
              </Link>
            ))}
            <Link href="/industries">
              <span>See industries</span>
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
