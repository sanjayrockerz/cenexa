import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";
import { PortfolioShowcase } from "@/components/portfolio/portfolio-showcase";
import { pageHeroVisuals } from "@/data/visual-assets";

export const metadata: Metadata = {
  title: "Portfolio | Cenexa Systems",
  description:
    "Explore real client websites, custom business software, billing systems, and digital marketing solutions delivered by Cenexa Systems.",
};

export default function PortfolioPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Portfolio"
        title="Show the work. Deliver verified value."
        description="Explore how Cenexa Systems designs, builds and deploys high-speed websites, custom business software, billing systems and automated marketing engines."
        visual={pageHeroVisuals.portfolio}
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Discuss a project <ArrowRight size={15} />
        </Link>
      </PageHero>

      <section className="cx-content-section cx-container">
        <SectionHeading
          eyebrow="Selected work"
          title="Engineered for real operational results."
          description="A selection of live client websites and business solutions delivered across beauty, fashion, food, retail, and healthcare."
        />

        <PortfolioShowcase />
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
