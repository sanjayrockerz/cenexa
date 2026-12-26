import { CenexaFooter } from "./cenexa-footer";
import { CenexaHeader } from "./cenexa-header";
import { GlobalFloatingWidgets } from "./global-floating-widgets";
import { ScrollReveal } from "./scroll-reveal";

export function CorporatePage({ children }: { children: React.ReactNode }) {
  return (
    <div id="top" className="corporate-page">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <CenexaHeader />
      <main id="main-content">{children}</main>
      <CenexaFooter />
      <GlobalFloatingWidgets />
      <ScrollReveal />
    </div>
  );
}
