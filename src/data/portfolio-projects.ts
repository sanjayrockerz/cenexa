export type PortfolioCategory = "Websites" | "Software" | "Marketing";

export interface WebsitePortfolioProject {
  id: string;
  businessName: string;
  industry: string;
  serviceCategory: "Website Development";
  filterCategory: "Websites";
  websiteUrl: string;
  imageSrc: string;
  imageAlt: string;
  description: string;
}

export interface SolutionPortfolioProject {
  id: string;
  businessName: string;
  industry: string;
  serviceCategory: string;
  filterCategory: Exclude<PortfolioCategory, "Websites">;
  description: string;
  tags: string[];
  artClass: string;
  imageSrc: string;
  imageAlt: string;
}

export type PortfolioProject = WebsitePortfolioProject | SolutionPortfolioProject;

export const WEBSITE_PORTFOLIO_PROJECTS: WebsitePortfolioProject[] = [
  { id: "red-rose-sweets", businessName: "Red Rose Sweets", industry: "Bakery, Pastries & Sweets", serviceCategory: "Website Development", filterCategory: "Websites", websiteUrl: "https://redrosesweets.com", imageSrc: "/images/portfolio/websites/red-rose-sweets.png", imageAlt: "Red Rose Sweets pastry and cake ordering website homepage handcrafted in Al Qurain, Kuwait", description: "Bespoke pastry and cake ordering website with curated menus, catering inquiries, and direct order flow." },
  { id: "shawarma-inn", businessName: "Shawarma Inn", industry: "Food & Beverage / Restaurant", serviceCategory: "Website Development", filterCategory: "Websites", websiteUrl: "https://www.shawarmainn.in/", imageSrc: "/images/portfolio/websites/shawarma-inn.png", imageAlt: "Shawarma Inn restaurant direct ordering website homepage with branch menu and WhatsApp ordering", description: "Direct online food ordering platform with branch menus, franchise details, and WhatsApp order integration." },
  { id: "palani-bed", businessName: "Palani Bed House", industry: "Mattresses & Home Furnishings", serviceCategory: "Website Development", filterCategory: "Websites", websiteUrl: "https://www.palanibedhouse.in/", imageSrc: "/images/portfolio/websites/palani-bed.webp", imageAlt: "Palani Bed House website homepage", description: "Mattress and home furnishing storefront." },
  { id: "shali-stone", businessName: "Shalistone", industry: "Fashion & Kids Apparel", serviceCategory: "Website Development", filterCategory: "Websites", websiteUrl: "https://shalistone.com", imageSrc: "/images/portfolio/websites/shali-stone.png", imageAlt: "Shalistone e-commerce website homepage featuring kids apparel collections and featured outfit cards", description: "Modern e-commerce storefront for kids apparel with curated lookbooks, product search, and cart checkout." },
];

/** Existing approved work retained for records, outside the four featured projects. */
export const ADDITIONAL_WEBSITE_PORTFOLIO_PROJECTS: WebsitePortfolioProject[] = [
  {
    id: "look-and-feel-beauty-parlour",
    businessName: "Look & Feel Beauty Parlour",
    industry: "Beauty, Bridal & Salon",
    serviceCategory: "Website Development",
    filterCategory: "Websites",
    websiteUrl: "https://lookandfeelbeautyparlour.com",
    imageSrc: "/images/portfolio/websites/look-and-feel-beauty-parlour.png",
    imageAlt: "Look & Feel Beauty Parlour website homepage showcasing bridal makeup, beauty services, and beautician courses",
    description: "Bridal makeup, salon services, and beautician course showcase with service booking and product catalog.",
  },
];

export const SOLUTION_PORTFOLIO_PROJECTS: SolutionPortfolioProject[] = [
  {
    id: "cloud-billing-pos",
    businessName: "Cloud Billing & Multi-Counter POS Suite",
    industry: "Retail & Wholesale",
    serviceCategory: "Billing Software",
    filterCategory: "Software",
    description:
      "Real-time GST billing software featuring barcode scanning, thermal printing, warehouse stock tracking, and supplier ledgers.",
    tags: ["Custom Software", "GST Invoicing", "Inventory"],
    artClass: "cx-portfolio-art--2",
    imageSrc: "/images/illustrations/selected-work/retail-pos-inventory.webp",
    imageAlt: "3D retail point-of-sale workspace with barcode scanner, inventory grid and invoice cards",
  },
  {
    id: "healthcare-clinic-management",
    businessName: "Healthcare Appointments & Clinic Management",
    industry: "Healthcare & Clinics",
    serviceCategory: "Custom Software",
    filterCategory: "Software",
    description:
      "Streamlined patient scheduling system, automated WhatsApp appointment reminders, and digital consultation records.",
    tags: ["Web Application", "Appointment Booking", "Database"],
    artClass: "cx-portfolio-art--3",
    imageSrc: "/images/illustrations/selected-work/apex-clinic-management.webp",
    imageAlt: "3D healthcare dashboard with appointment planning, patient records and medical workflow panels",
  },
  {
    id: "omnichannel-whatsapp-marketing",
    businessName: "Omnichannel WhatsApp Chatbot & Marketing Suite",
    industry: "E-Commerce & Growth",
    serviceCategory: "Digital Marketing & AI",
    filterCategory: "Marketing",
    description:
      "Automated customer inquiry routing, WhatsApp catalog checkout, customer support ticketing, and campaign performance analytics.",
    tags: ["WhatsApp API", "AI Automation", "Lead Generation"],
    artClass: "cx-portfolio-art--4",
    imageSrc: "/images/illustrations/selected-work/ecommerce-brands.webp",
    imageAlt: "3D e-commerce storefront with product cards, shopping bag and checkout interface",
  },
];

export const ALL_PORTFOLIO_PROJECTS: PortfolioProject[] = [
  ...WEBSITE_PORTFOLIO_PROJECTS,
  ...ADDITIONAL_WEBSITE_PORTFOLIO_PROJECTS,
  ...SOLUTION_PORTFOLIO_PROJECTS,
];
