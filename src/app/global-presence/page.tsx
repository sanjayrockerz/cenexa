import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Globe2 } from "lucide-react";
import { internationalMarkets } from "@/data/site";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";

export const metadata: Metadata = {
  title: "Global Presence | Cenexa Systems",
  description: "Global reach. Local understanding. Explore the markets Cenexa can support.",
};

export default function GlobalPresencePage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Global Presence"
        title="Global reach. Local understanding."
        description="A connected team for businesses working across markets, with room for local context in the way we plan, build and communicate."
      >
        <Link href="/contact" className="cx-button cx-button--light">
          Talk about your market <ArrowRight size={15} />
        </Link>
      </PageHero>
      <section className="cx-content-section cx-container">
        <div className="cx-world-map">
          <Globe2 size={96} />
          <div>
            <p className="cx-eyebrow">11 markets</p>
            <h2>One global view with local conversations.</h2>
            <p>We support conversations with businesses in each of these markets.</p>
          </div>
        </div>
        <SectionHeading eyebrow="Markets" title="Where the work can meet you." />
        <div className="cx-market-page-grid">
          {internationalMarkets.map((market) => (
            <Link key={market.code} href={`/contact?market=${encodeURIComponent(market.name)}`}>
              <span className="cx-market-flag-rect" aria-hidden="true">
                <Image src={market.flagSrc} alt="" width={64} height={42} />
              </span>
              <strong>{market.name}</strong>
              <ArrowRight size={14} />
            </Link>
          ))}
        </div>
      </section>
      <div className="cx-container">
        <ConsultationCta title="Choose a market and start the conversation." />
      </div>
    </CorporatePage>
  );
}
