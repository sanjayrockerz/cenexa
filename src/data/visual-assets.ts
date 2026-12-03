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
    src: "/images/illustrations/selected-work/logistics-transport.webp",
    alt: "Glossy 3D logistics and operations dashboard with routes, fleet markers and connected business systems",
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

export type SelectedWorkProject = {
  id: string;
  number: string;
  category: string;
  title: string;
  copy: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
};

export const selectedWorkProjects: SelectedWorkProject[] = [
  {
    id: "restaurant-digital-platform",
    number: "01",
    category: "WEB DEVELOPMENT",
    title: "Restaurant digital platform",
    copy: "Online ordering · reservations · hospitality",
    imageSrc: "/images/illustrations/selected-work/restaurant-online-ordering.webp",
    imageAlt: "3D restaurant ordering platform shown on a tablet and phone with menu cards, cart and reservation cues",
    href: "/contact?service=website-development",
  },
  {
    id: "apex-clinic-management",
    number: "02",
    category: "CUSTOM SOFTWARE",
    title: "Apex Clinic Management",
    copy: "Patient records · appointments · clinic workflow",
    imageSrc: "/images/illustrations/selected-work/apex-clinic-management.webp",
    imageAlt: "3D healthcare dashboard with appointment planning, patient records and medical workflow panels",
    href: "/contact?service=custom-software",
  },
  {
    id: "retail-flow-pos",
    number: "03",
    category: "BILLING SOFTWARE",
    title: "Retail Flow POS & Inventory",
    copy: "Point of sale · inventory · invoicing",
    imageSrc: "/images/illustrations/selected-work/retail-pos-inventory.webp",
    imageAlt: "3D retail point-of-sale workspace with barcode scanner, inventory grid and invoice cards",
    href: "/contact?service=billing-software",
  },
  {
    id: "real-estate-properties",
    number: "04",
    category: "WEB DEVELOPMENT",
    title: "Real Estate & Properties",
    copy: "Property listings · home cards · architecture",
    imageSrc: "/images/illustrations/selected-work/real-estate-properties.webp",
    imageAlt: "3D real estate website interface with property listing cards, modern homes and map cues",
    href: "/contact?service=website-development",
  },
  {
    id: "ecommerce-brands",
    number: "05",
    category: "DIGITAL COMMERCE",
    title: "E-commerce & Brands",
    copy: "Storefronts · product cards · checkout",
    imageSrc: "/images/illustrations/selected-work/ecommerce-brands.webp",
    imageAlt: "3D e-commerce storefront with product cards, shopping bag and checkout interface",
    href: "/contact?service=website-development",
  },
  {
    id: "logistics-transport",
    number: "06",
    category: "BUSINESS SOFTWARE",
    title: "Logistics & Transport",
    copy: "Routes · fleet tracking · shipment flow",
    imageSrc: "/images/illustrations/selected-work/logistics-transport.webp",
    imageAlt: "3D logistics dashboard with route map, delivery tracking cards and fleet markers",
    href: "/contact?service=custom-software",
  },
];
