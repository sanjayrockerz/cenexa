import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { PageHero } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

export const metadata: Metadata = {
  title: "Privacy Policy | Cenexa Systems",
  description: "Official Privacy Policy of Cenexa Systems regarding customer data protection, confidentiality, and digital privacy.",
};

export default function PrivacyPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Legal / Privacy"
        title="Privacy Policy"
        description="How Cenexa Systems collects, processes, and protects your personal and business data across our services and applications."
        visual={pageHeroVisuals.privacy}
      />

      <section className="cx-content-section cx-container cx-narrow">
        <div className="space-y-8 text-slate-700 text-sm leading-relaxed">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">1. Overview &amp; Scope</h2>
            <p>
              Cenexa Systems (&quot;Cenexa&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is committed to protecting the privacy and security of your personal data. This Privacy Policy outlines our practices concerning the collection, use, and disclosure of information when you access our website, use our software solutions, or request consultations.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">2. Information We Collect</h2>
            <p>We may collect information you provide directly, including:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1.5 text-slate-600">
              <li>Contact details such as name, email address, phone number, and business entity.</li>
              <li>Project specifications, inquiry messages, and consultation requests.</li>
              <li>Billing and invoicing information necessary for commercial transactions.</li>
              <li>Technical usage data including IP address, browser type, and interaction metrics.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">3. Purpose of Data Processing</h2>
            <p>
              Data collected is utilized strictly to provide, maintain, and improve our services, communicate with clients regarding project deliverables, generate invoices, provide technical support, and fulfill contractual or statutory compliance obligations.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">4. Data Confidentiality &amp; Security</h2>
            <p>
              We implement industry-standard encryption, strict access controls, and audited security procedures to prevent unauthorized data exposure, alteration, or deletion. We do not sell, rent, or trade your personal data to third parties.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">5. Registered Office &amp; Contact</h2>
            <p>
              For questions regarding this policy or your data rights, contact us at:
            </p>
            <div className="mt-2 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <strong className="block text-slate-900">Cenexa Systems</strong>
              <p>Main Office: No. 24/25, Anna Street, Madhavaram, Chennai - 600060, Tamil Nadu, India</p>
              <p>Email: <a href={`mailto:${COMPANY_PUBLIC_EMAIL}`} className="text-[#175cff] font-semibold">{COMPANY_PUBLIC_EMAIL}</a></p>
              <p>WhatsApp: +91 99949 81576</p>
            </div>
          </div>
        </div>
      </section>
    </CorporatePage>
  );
}
