import type { ServiceSlug } from "./website-content";

export type ServiceHeroVisual = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  variant?: "website-development-3d" | "service-3d";
};

export const serviceHeroVisuals: Record<ServiceSlug, ServiceHeroVisual> = {
  "website-development": {
    src: "/images/illustrations/services/website-development-3d.webp",
    alt: "Glossy 3D illustration of a responsive website interface on desktop and mobile devices",
    width: 1536,
    height: 1024,
    variant: "website-development-3d",
  },
  "custom-billing-software": {
    src: "/images/illustrations/services/custom-billing-software-3d.webp",
    alt: "3D point-of-sale billing and inventory illustration with stock management and receipt printing",
    width: 1536,
    height: 1024,
    variant: "service-3d",
  },
  "ai-automation-whatsapp-chatbots": {
    src: "/images/illustrations/services/ai-automation-whatsapp-chatbots-3d.webp",
    alt: "3D AI automation hub connecting chatbot, email, calendar, and task workflow tools",
    width: 1536,
    height: 1024,
    variant: "service-3d",
  },
  "digital-marketing": {
    src: "/images/hero/digital-marketing-dashboard.webp",
    alt: "Digital marketing campaign dashboard with analytics, creatives, and channel progress",
    width: 883,
    height: 592,
  },
};

export const secondaryServiceVisuals = {
  billingSoftware: {
    src: "/images/hero/billing-software.webp",
    alt: "Invoice, inventory, and payment status cards interface",
  },
  whatsappChatbot: {
    src: "/images/hero/whatsapp-chatbot.webp",
    alt: "WhatsApp chatbot conversation with enquiry confirmation and quick replies",
  },
} as const;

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
    src: "/images/hero/about-us-3d.webp",
    alt: "3D illustration of a team collaborating around a connected blue business hub",
    width: 1536,
    height: 1024,
    variant: "service-3d",
  },
  careers: {
    src: "/images/hero/internships-3d.webp",
    alt: "3D illustration of a hands-on technical internship journey with code, learning steps, and graduation cap",
    width: 1536,
    height: 1024,
    variant: "service-3d",
  },
} satisfies Record<"industries" | "portfolio" | "about" | "careers", ServiceHeroVisual>;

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
  { id: "red-rose-sweets", number: "01", category: "SWEETS & BAKERY", title: "Red Rose Sweets", copy: "Online ordering · bakery · catering", imageSrc: "/images/portfolio/websites/red-rose-sweets.png", imageAlt: "Red Rose Sweets approved website screenshot", href: "https://redrosesweets.com" },
  { id: "shawarma-inn", number: "02", category: "RESTAURANT", title: "Shawarma Inn", copy: "Restaurant menus · ordering · branches", imageSrc: "/images/portfolio/websites/shawarma-inn.png", imageAlt: "Shawarma Inn approved restaurant website screenshot", href: "https://www.shawarmainn.in/" },
  { id: "shalistone", number: "03", category: "E-COMMERCE", title: "Shalistone", copy: "Kids apparel · storefront · product collections", imageSrc: "/images/portfolio/websites/shali-stone.png", imageAlt: "Shalistone approved e-commerce website screenshot", href: "https://shalistone.com" },
  { id: "palani-bed-house", number: "04", category: "HOME FURNISHINGS", title: "Palani Bed House", copy: "Mattresses · bedroom furniture · online store", imageSrc: "/images/portfolio/websites/palani-bed.webp", imageAlt: "Palani Bed House approved website screenshot", href: "https://www.palanibedhouse.in/" },
];
