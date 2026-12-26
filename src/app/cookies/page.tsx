import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { PageHero } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";

export const metadata: Metadata = {
  title: "Cookies & Tracking Policy | Cenexa Systems",
  description: "Learn how Cenexa Systems uses cookies and tracking technologies to ensure functionality and improve experience.",
};

export default function CookiesPage() {
  return (
    <CorporatePage>
      <PageHero
        eyebrow="Legal / Cookies"
        title="Cookie Notice"
        description="Understanding how cookies, local preferences, and session tokens function across Cenexa Systems websites and client portals."
        visual={pageHeroVisuals.cookies}
      />

      <section className="cx-content-section cx-container cx-narrow">
        <div className="space-y-8 text-slate-700 text-sm leading-relaxed">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">1. What are Cookies?</h2>
            <p>
              Cookies are small text files placed on your device by websites you visit. They are widely used to make websites work efficiently, remember your preferences, and provide analytical insights to website operators.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">2. Types of Cookies We Use</h2>
            <div className="space-y-3 mt-3">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <strong className="block text-slate-900 text-xs">Strictly Necessary Cookies</strong>
                <p className="text-xs text-slate-600 mt-1">
                  Required for system navigation, security authentication, and session persistence. These cannot be switched off.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200">
                <strong className="block text-slate-900 text-xs">Performance &amp; Analytics Cookies</strong>
                <p className="text-xs text-slate-600 mt-1">
                  Allow us to analyze visitor traffic patterns and navigation paths to enhance website performance and responsiveness.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200">
                <strong className="block text-slate-900 text-xs">Functional &amp; Preference Cookies</strong>
                <p className="text-xs text-slate-600 mt-1">
                  Remember your selections, such as cookie banner decisions and consultation form preferences.
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#0B1F40] mb-2">3. Managing Your Choices</h2>
            <p>
              You can modify your cookie preferences at any time through our interactive consent manager, or configure your web browser to block or alert you about cookies. Note that blocking necessary cookies may affect website functionality.
            </p>
          </div>
        </div>
      </section>
    </CorporatePage>
  );
}
