export type ShowcaseProject = {
  id: string;
  businessName: string;
  industry: string;
  serviceCategory: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  imageFit: "cover" | "contain";
  websiteUrl?: string;
};

export const WEBSITE_PORTFOLIO_PROJECTS: ShowcaseProject[] = [
  {
    id: "red-rose-sweets",
    businessName: "Red Rose Sweets",
    industry: "E-commerce",
    serviceCategory: "E-commerce",
    description: "An online storefront for sweets, bakery orders and catering enquiries.",
    imageSrc: "/images/portfolio/websites/red-rose-sweets.png",
    imageAlt: "Red Rose Sweets online ordering website",
    imageFit: "contain",
    websiteUrl: "https://redrosesweets.com",
  },
  {
    id: "shawarma-inn",
    businessName: "Shawarma Inn",
    industry: "Food & Beverage",
    serviceCategory: "Website Development",
    description: "A restaurant website with branch menus and direct online ordering.",
    imageSrc: "/images/portfolio/websites/shawarma-inn.png",
    imageAlt: "Shawarma Inn restaurant website with menu and ordering information",
    imageFit: "contain",
    websiteUrl: "https://www.shawarmainn.in/",
  },
  {
    id: "palani-bed",
    businessName: "Palani Bed House",
    industry: "Home Furnishings",
    serviceCategory: "Website Development",
    description: "A product-led storefront for beds, mattresses and bedroom furnishings.",
    imageSrc: "/images/portfolio/websites/palani-bed.webp",
    imageAlt: "Palani Bed website homepage",
    imageFit: "contain",
    websiteUrl: "https://www.palanibedhouse.in/",
  },
  {
    id: "shalistone",
    businessName: "Shalistone",
    industry: "Fashion & Kids Apparel",
    serviceCategory: "Website Development",
    description: "A kids apparel storefront with curated collections and product discovery.",
    imageSrc: "/images/portfolio/websites/shali-stone.png",
    imageAlt: "Shalistone e-commerce website featuring kids apparel collections",
    imageFit: "contain",
    websiteUrl: "https://shalistone.com",
  },
];

export const SOFTWARE_PORTFOLIO_PROJECTS: ShowcaseProject[] = [
  {
    id: "sri-sakthi-pugazh-tex",
    businessName: "Sri Sakthi Pugazh Tex",
    industry: "Textile & Wholesale",
    serviceCategory: "Billing & POS Software",
    description: "Textile billing, advance orders, inventory and business operations management.",
    imageSrc: "/images/portfolio/software/sri-sakthi-pugazh-tex-pos.webp",
    imageAlt: "Sri Sakthi Pugazh Tex point-of-sale billing panel",
    imageFit: "contain",
  },
  {
    id: "nalam-care-medicals",
    businessName: "Nalam Care Medicals",
    industry: "Healthcare / Pharmacy",
    serviceCategory: "Pharmacy Billing Software",
    description: "Pharmacy billing, medicine inventory, stock alerts and retail management.",
    imageSrc: "/images/portfolio/software/nalam-care-medicals-billing.webp",
    imageAlt: "Nalam Care Medicals pharmacy billing and inventory workspace",
    imageFit: "contain",
  },
  {
    id: "sri-saraswathy-musicals",
    businessName: "Sri Saraswathy Musicals",
    industry: "Retail & Wholesale",
    serviceCategory: "Custom Business Management Software",
    description: "Multi-branch inventory, sales, service management and business operations.",
    imageSrc: "/images/portfolio/software/sri-saraswathy-musicals-activity.webp",
    imageAlt: "Sri Saraswathy Musicals multi-branch activity dashboard",
    imageFit: "contain",
  },
  {
    id: "chaayakkaada",
    businessName: "8:2 Chaayakkaada",
    industry: "F&B / Hospitality",
    serviceCategory: "Custom Restaurant Management Software",
    description: "Restaurant inventory, menu management, orders and operational workflows.",
    imageSrc: "/images/portfolio/software/chaayakkaada-inventory.webp",
    imageAlt: "8:2 Chaayakkaada restaurant inventory management workspace",
    imageFit: "contain",
  },
];

export const HOMEPAGE_FEATURED_PROJECTS: ShowcaseProject[] = [
  ...WEBSITE_PORTFOLIO_PROJECTS,
  {
    id: "dhanyas-boutique",
    businessName: "Dhanya's Boutique",
    industry: "Fashion & Sarees",
    serviceCategory: "Website Development",
    description: "A boutique storefront for discovering saree collections and shopping online.",
    imageSrc: "/images/portfolio/websites/dhanyas-boutique-homepage.webp",
    imageAlt: "Dhanya's Boutique website homepage featuring saree collections and online shopping",
    imageFit: "contain",
    websiteUrl: "https://dhanyasboutique.com",
  },
  {
    id: "look-and-feel-beauty-parlour",
    businessName: "Look & Feel Beauty Parlour",
    industry: "Beauty & Bridal",
    serviceCategory: "Website Development",
    description: "A beauty website showcasing bridal makeup, salon services and beautician courses.",
    imageSrc: "/images/portfolio/websites/look-and-feel-beauty-homepage.webp",
    imageAlt: "Look & Feel Beauty Parlour homepage showcasing bridal beauty services and courses",
    imageFit: "contain",
    websiteUrl: "https://lookandfeelbeautyparlour.com",
  },
];

export const BILLING_SOFTWARE_PROJECTS: ShowcaseProject[] = SOFTWARE_PORTFOLIO_PROJECTS.slice(0, 2);
export const CUSTOM_SOFTWARE_PROJECTS: ShowcaseProject[] = SOFTWARE_PORTFOLIO_PROJECTS.slice(2);

/** Historical website portfolio data retained for internal references. */
export const ADDITIONAL_WEBSITE_PORTFOLIO_PROJECTS: ShowcaseProject[] = [
  {
    id: "look-and-feel-beauty-parlour",
    businessName: "Look & Feel Beauty Parlour",
    industry: "Beauty, Bridal & Salon",
    serviceCategory: "Website Development",
    description: "A website for bridal makeup, salon services and beautician courses.",
    imageSrc: "/images/portfolio/websites/look-and-feel-beauty-parlour.png",
    imageAlt: "Look & Feel Beauty Parlour website homepage",
    imageFit: "contain",
    websiteUrl: "https://lookandfeelbeautyparlour.com",
  },
];

export const ALL_PORTFOLIO_PROJECTS: ShowcaseProject[] = [
  ...WEBSITE_PORTFOLIO_PROJECTS,
  ...ADDITIONAL_WEBSITE_PORTFOLIO_PROJECTS,
  ...SOFTWARE_PORTFOLIO_PROJECTS,
];
