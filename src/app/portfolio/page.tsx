import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";

export const metadata: Metadata = {
  title: "Portfolio | Cenexa Systems",
  description: "Explore featured projects and digital solutions delivered by Cenexa Systems worldwide.",
};

const categories = ["All work", "Websites", "Software", "Marketing"];

const PORTFOLIO_PROJECTS = [
  {
    title: "E-Commerce & Digital Retail Platform",
    category: "Websites",
    description: "High-performance digital storefront engineered with responsive layout, automated inventory sync, and localized checkout.",
    tags: ["Next.js", "Tailwind CSS", "Payment Gateway"],
    artClass: "cx-portfolio-art--1",
  },
  {
    title: "Cloud Billing & Multi-Counter POS Suite",
    category: "Software",
    description: "Real-time GST billing software featuring barcode scanning, thermal printing, warehouse stock tracking, and supplier ledgers.",
    tags: ["Custom Software", "GST Invoicing", "Inventory"],
    artClass: "cx-portfolio-art--2",
  },
  {
    title: "Healthcare Appointments & Clinic Management",
    category: "Software",
    description: "Streamlined patient scheduling system, automated WhatsApp appointment reminders, and digital consultation records.",
    tags: ["Web Application", "Appointment Booking", "Database"],
    artClass: "cx-portfolio-art--3",
  },
  {
    title: "Omnichannel WhatsApp Chatbot & Marketing Suite",
    category: "Marketing",
    description: "Automated customer inquiry routing, WhatsApp catalog checkout, customer support ticketing, and campaign performance analytics.",
    tags: ["WhatsApp API", "AI Automation", "Lead Generation"],
    artClass: "cx-portfolio-art--4",
  },
];

export default function PortfolioPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Portfolio"
        title="Show the work. Deliver verified value."
        description="Explore how Cenexa Systems designs, builds and deploys high-speed websites, custom business software, billing systems and automated marketing engines."
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Discuss a project <ArrowRight size={15} />
        </Link>
      </PageHero>

      <section className="cx-content-section cx-container">
        <SectionHeading
          eyebrow="Selected work"
          title="Engineered for real operational results."
          description="A selection of client solutions delivered across Singapore, Malaysia, India, the Middle East and worldwide."
        />

        <div className="cx-filter-bar" role="group" aria-label="Portfolio categories">
          {categories.map((category, index) => (
            <button
              key={category}
              type="button"
              className={index === 0 ? "is-active" : ""}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="cx-portfolio-grid">
          {PORTFOLIO_PROJECTS.map((project, index) => (
            <article key={project.title}>
              <div className={`cx-portfolio-art ${project.artClass}`}>
                <span className="font-bold tracking-wider">{project.category}</span>
              </div>
              <p className="cx-eyebrow">Case Study / 0{index + 1}</p>
              <h2>{project.title}</h2>
              <p>{project.description}</p>
              <div className="flex flex-wrap gap-1.5 my-3">
                {project.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <Link href="/contact" className="cx-arrow-link mt-2">
                Inquire about this capability <ArrowRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <div className="cx-container">
        <ConsultationCta
          eyebrow="START A CONVERSATION"
          title="Have a project in mind? Let's build it together."
          description="Tell us what you're building, improving or automating. We'll help you find the right next step."
        />
      </div>
    </CorporatePage>
  );
}
