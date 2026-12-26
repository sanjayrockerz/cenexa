import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { PageHero } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";

export const metadata: Metadata = {
  title: "Terms of Use | Cenexa Systems",
  description: "Official Terms of Use governing service delivery, intellectual property, and agreements with Cenexa Systems.",
};

export default function TermsPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Legal / Terms"
        title="Terms of Use"
        description="The terms and conditions that govern your engagement with Cenexa Systems and access to our digital services."
        visual={pageHeroVisuals.terms}
      />

      <section className="cx-content-section cx-container cx-narrow">
        <div className="space-y-8 text-slate-700 text-sm leading-relaxed">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">1. Agreement to Terms</h2>
            <p>
              By accessing or using the Cenexa Systems website, customer portal, or service deliverables, you agree to be bound by these Terms of Use and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using this website or our software solutions.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">2. Services &amp; Project Engagements</h2>
            <p>
              Cenexa Systems provides website engineering, custom business software, billing applications, AI automation, WhatsApp chatbots, and digital performance services. All custom deliverables are governed by formal statements of work (SOW) and project milestone agreements.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">3. Intellectual Property Rights</h2>
            <p>
              All software designs, code frameworks, brand trademarks, and documentation published on this platform remain the exclusive property of Cenexa Systems or its respective clients upon full settlement of contractual obligations. Unauthorized reproduction or reverse engineering is prohibited.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">4. Payment &amp; Invoicing Terms</h2>
            <p>
              All invoices issued by Cenexa Systems follow statutory billing requirements with sequential numbering. Payment terms, advance requirements, and credit settlements are established in the respective client engagement contract.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">5. Governing Law &amp; Jurisdiction</h2>
            <p>
              These terms are governed by the laws of India. Any legal disputes shall be subject to the exclusive jurisdiction of the competent courts in Chennai, Tamil Nadu.
            </p>
          </div>
        </div>
      </section>
    </CorporatePage>
  );
}
