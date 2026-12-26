import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Bot,
  Box,
  ChartNoAxesColumnIncreasing,
  Code2,
  Cpu,
  Dumbbell,
  Factory,
  FileText,
  GraduationCap,
  Handshake,
  Hotel,
  Megaphone,
  Monitor,
  ShoppingCart,
  Utensils,
  CirclePlus,
  Building2,
} from "lucide-react";
import { internationalMarkets, services } from "@/data/site";
import { HeroCharacterScene } from "./hero-scene";
import { MobileMarketsCarousel } from "./markets-carousel";
import { ConsultationLink, WhatsAppIcon } from "./shared";

export function HeroSection() {
  return (
    <section className="cx-hero cx-hero--cinematic" data-reference-section="01" aria-labelledby="hero-heading">
      <div className="cx-container cx-hero__inner">
        <div className="cx-hero__copy">
          <p className="cx-eyebrow">
            <span className="cx-eyebrow__dot" aria-hidden="true" />
            TECHNOLOGY <span>·</span> MARKETING <span>· GLOBAL GROWTH</span>
          </p>
          <h1 id="hero-heading">
            We build the technology and marketing that{" "}
            <span>grow your business.</span>
          </h1>
          <p className="cx-hero__description">
            Websites, custom &amp; billing software, AI automation, WhatsApp chatbots and Meta advertising. One team, serving businesses across 11 markets worldwide.
          </p>
          <div className="cx-hero__actions">
            <ConsultationLink />
          </div>
        </div>
        <HeroCharacterScene />
      </div>
      <div className="cx-hero__wave" aria-hidden="true">
        <svg viewBox="0 0 1440 72" preserveAspectRatio="none">
          <path d="M0 16 C 360 68, 1080 68, 1440 16 L 1440 72 L 0 72 Z" fill="#ffffff" />
        </svg>
      </div>
    </section>
  );
}

const showcaseServices = [
  {
    slug: "website-development",
    title: "Website Development",
    description: "Modern, fast and conversion-focused websites for businesses of all sizes.",
    icon: Monitor,
    art: "website",
  },
  {
    slug: "custom-billing-software",
    title: "Custom & Billing Software",
    description: "Tailored industry software, GST billing, invoicing and inventory in one system.",
    icon: Code2,
    art: "software",
  },
  {
    slug: "ai-automation-whatsapp-chatbots",
    title: "AI Automation & WhatsApp Chatbots",
    description: "Automate workflows, qualify leads, send follow-ups and handle WhatsApp support 24/7.",
    icon: Bot,
    art: "ai",
  },
  {
    slug: "digital-marketing",
    title: "Digital Marketing",
    description: "Grow your brand, generate quality leads and increase sales with Meta advertising.",
    icon: Megaphone,
    art: "marketing",
  },
] as const;

export function OurServicesSection() {
  return (
    <section id="services" className="cx-services-showcase cx-public-section" data-reference-section="03" aria-labelledby="services-heading">
      <div className="cx-container">
        <div className="cx-services-showcase__header">
          <span className="cx-section-pill">OUR SERVICES</span>
          <h2 id="services-heading">Our Services</h2>
          <p>
            End-to-end technology and marketing solutions to build, automate and grow your business.
          </p>
        </div>

        <div className="cx-services-showcase__grid">
          {showcaseServices.map((service) => {
            const Icon = service.icon;
            return (
              <Link
                key={service.slug}
                href={`/services/${service.slug}`}
                className="cx-service-showcase-card"
              >
                <div className="cx-service-showcase-card__content">
                  <span
                    className={`cx-service-showcase-card__icon cx-service-showcase-card__icon--${service.art}`}
                    aria-hidden="true"
                  >
                    <Icon size={20} />
                  </span>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <span className="cx-service-showcase-card__link">
                    Learn More <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
                <ServiceShowcaseArt kind={service.art} />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ServiceShowcaseArt({ kind }: { kind: typeof showcaseServices[number]["art"] }) {
  if (kind === "website") {
    return (
      <div className="cx-svc-art cx-svc-art--website" aria-hidden="true">
        <div className="cx-svc-laptop">
          <div className="cx-svc-laptop__screen">
            <div className="cx-svc-laptop__top"><i /><i /><i /></div>
            <div className="cx-svc-laptop__hero">
              <div className="cx-svc-laptop__copy"><span /><span /></div>
              <div className="cx-svc-laptop__box" />
            </div>
          </div>
          <div className="cx-svc-laptop__base" />
        </div>
      </div>
    );
  }
  if (kind === "software") {
    return (
      <div className="cx-svc-art cx-svc-art--software" aria-hidden="true">
        <div className="cx-svc-code-window">
          <div className="cx-svc-code-top"><i /><i /><i /></div>
          <div className="cx-svc-code-lines">
            <span className="w-70 is-blue" />
            <span className="w-50" />
            <span className="w-85 is-cyan" />
            <span className="w-60" />
            <span className="w-40 is-blue" />
          </div>
        </div>
      </div>
    );
  }
  if (kind === "ai") {
    return (
      <div className="cx-svc-art cx-svc-art--ai" aria-hidden="true">
        <div className="cx-svc-bot">
          <div className="cx-svc-bot__antenna" />
          <div className="cx-svc-bot__head">
            <div className="cx-svc-bot__visor">
              <i />
              <i />
            </div>
          </div>
          <div className="cx-svc-bot__body" />
        </div>
      </div>
    );
  }
  return (
    <div className="cx-svc-art cx-svc-art--marketing" aria-hidden="true">
      <div className="cx-svc-growth">
        <div className="cx-svc-growth__chart">
          <svg className="cx-svc-growth__arrow" viewBox="0 0 94 26" fill="none">
            <path d="M8 22 C32 18, 56 11, 84 4" stroke="#246bfe" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M77 3 L86 3.5 L82 11" stroke="#246bfe" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="cx-svc-growth__bars">
            {[32, 48, 66, 92].map((h, i) => (
              <i key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
        <div className="cx-svc-growth__badges">
          <b className="is-meta">∞</b>
          <b className="is-ig">◎</b>
          <b className="is-yt">▶</b>
        </div>
      </div>
    </div>
  );
}

export function GlobalMarketsStrip() {
  return (
    <section className="cx-markets" data-reference-section="02" aria-labelledby="markets-heading">
      <div className="cx-container">
        <h2 id="markets-heading">Trusted by businesses across 11 markets</h2>
        <ul className="cx-market-grid" aria-label="Markets served">
          {internationalMarkets.map((market) => (
            <li key={market.code} className="cx-market-item">
              <span className="cx-market-flagpole" aria-hidden="true">
                <span className="cx-market-flagpole__mast" />
                <Image className="cx-market-flagpole__flag" src={market.flagSrc} alt="" width={72} height={48} />
                <span className="cx-market-flagpole__base" />
              </span>
              <span className="cx-market-name">{market.name}</span>
            </li>
          ))}
        </ul>
        <MobileMarketsCarousel />
      </div>
    </section>
  );
}

const serviceIcons = [Monitor, Box, FileText, Cpu, WhatsAppIcon, ChartNoAxesColumnIncreasing];

export function ServicesGrid() {
  return (
    <section id="services-grid" className="cx-services cx-container" aria-label="Our six services">
      <div className="cx-services-grid">
        {services.map((service, index) => {
          const Icon = serviceIcons[index];
          return (
            <Link key={service.slug} className="cx-service-card" href={`/services/${service.slug}`}>
              <span className={`cx-service-icon ${index === 4 ? "cx-service-icon--whatsapp" : ""}`}>
                <Icon />
              </span>
              <div>
                <h2>{service.title.replace(" for Industry", "")}</h2>
                <p>{service.shortDescription}</p>
              </div>
              <span className="cx-round-arrow" aria-hidden="true">
                <ArrowRight size={15} />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

const industryItems = [
  ["Retail & Wholesale", ShoppingCart],
  ["Restaurants & Cafés", Utensils],
  ["Healthcare & Clinics", CirclePlus],
  ["Education & Schools", GraduationCap],
  ["Real Estate", Building2],
  ["Hospitality", Hotel],
  ["Manufacturing", Factory],
  ["Beauty & Fitness", Dumbbell],
  ["Services", Handshake],
] as const;

export function IndustriesStrip() {
  return (
    <section className="cx-industries cx-container" data-reference-section="04" aria-labelledby="industries-heading">
      <h2 id="industries-heading">Industries we serve</h2>
      <div className="cx-industry-list">
        {industryItems.map(([label, Icon]) => (
          <Link key={label} href={`/industries?industry=${encodeURIComponent(label)}`}>
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
