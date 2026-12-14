import type { ServiceSlug } from "./website-content";

export type ServiceHeroVisual = {
  src: string;
  alt: string;
};

export const serviceHeroVisuals: Record<ServiceSlug, ServiceHeroVisual> = {
  "website-development": {
    src: "/images/illustrations/services/website-development.webp",
    alt: "Glossy 3D desktop and mobile devices showing a responsive website interface with floating UI cards",
  },
  "billing-software": {
    src: "/images/illustrations/services/billing-software.webp",
    alt: "Glossy 3D billing workspace with invoice cards, totals, charts and a point-of-sale screen",
  },
  "ai-automation": {
    src: "/images/illustrations/services/ai-automation.webp",
    alt: "Glossy 3D AI automation workflow with connected nodes, process cards and a circuit-inspired core",
  },
  "whatsapp-chatbot": {
    src: "/images/illustrations/services/whatsapp-chatbot.webp",
    alt: "Glossy 3D smartphone with message cards and an automated business conversation flow",
  },
  "digital-marketing": {
    src: "/images/illustrations/services/digital-marketing.webp",
    alt: "Glossy 3D campaign dashboard with analytics charts, creative cards and growth arrows",
  },
  "custom-software": {
    src: "/images/illustrations/services/custom-software.webp",
    alt: "Glossy 3D custom business platform made from connected application screens on desktop, tablet and phone",
  },
};

export const pageHeroVisuals = {
  industries: {
    src: "/images/industry-visual.webp",
    alt: "Retail and wholesale operations with point of sale, inventory and packaged products",
  },
  portfolio: {
    src: "/images/illustrations/selected-work/ecommerce-brands.webp",
    alt: "Glossy 3D e-commerce storefront with product cards, shopping bag and checkout interface",
  },
  about: {
    src: "/images/illustrations/services/custom-software.webp",
    alt: "Glossy 3D custom software platform shown across connected desktop, tablet and mobile screens",
  },
} satisfies Record<"industries" | "portfolio" | "about", ServiceHeroVisual>;
