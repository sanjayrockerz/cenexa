export type ShowcaseProject = {
  id: string;
  businessName: string;
  industry: string;
  serviceCategory: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  imageFit: "cover" | "contain";
  imageWidth?: number;
  imageHeight?: number;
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
    imageWidth: 1672,
    imageHeight: 941,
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
    imageWidth: 1672,
    imageHeight: 941,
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
    imageWidth: 1672,
    imageHeight: 941,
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
    imageWidth: 1672,
    imageHeight: 941,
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

export const BILLING_SOFTWARE_PROJECTS: ShowcaseProject[] = [
  ...SOFTWARE_PORTFOLIO_PROJECTS.slice(0, 2),
  {
    id: "bhuvana-bridal-pos",
    businessName: "Bhuvana Bridal and Covering",
    industry: "Bridal & Jewellery",
    serviceCategory: "Billing & POS Software",
    description: "POS billing panel with offline and online orders, advance orders, outstanding credits and GST invoicing.",
    imageSrc: "/images/portfolio/software/bhuvana-bridal-pos.webp",
    imageAlt: "Bhuvana Bridal and Covering POS billing panel with customer details, order items and checkout",
    imageFit: "contain",
    imageWidth: 1600,
    imageHeight: 764,
  },
  {
    id: "mr-black-menswear-pos",
    businessName: "Mr.Black Men's Wear",
    industry: "Apparel & Retail",
    serviceCategory: "Billing & POS Software",
    description: "Retail POS billing with barcode/catalog lookup, customer birthday tracking, discounts and GST billing.",
    imageSrc: "/images/portfolio/software/mr-black-menswear-pos.webp",
    imageAlt: "Mr.Black Men's Wear POS billing panel with catalog items, coupons and invoice summary",
    imageFit: "contain",
    imageWidth: 1600,
    imageHeight: 764,
  },
  {
    id: "daddys-home-pos",
    businessName: "Daddy's Home",
    industry: "Apparel & Retail",
    serviceCategory: "Billing & POS Software",
    description: "POS billing with searchable product catalog, membership and loyalty toggles, coupon codes and tax options.",
    imageSrc: "/images/portfolio/software/daddys-home-pos-catalog.webp",
    imageAlt: "Daddy's Home POS billing panel showing searchable catalog items and GST invoice options",
    imageFit: "contain",
    imageWidth: 1600,
    imageHeight: 764,
  },
  {
    id: "sree-mahalakshmi-trendz-pos",
    businessName: "Sree Mahalakshmi Trendz",
    industry: "Retail & Apparel",
    serviceCategory: "Billing & POS Software",
    description: "POS billing workspace for customer details, order items, checkout and billing totals.",
    imageSrc: "/images/portfolio/software/sree-mahalakshmi-trendz-pos.jpeg",
    imageAlt: "Sree Mahalakshmi Trendz POS billing panel with customer details, order items and current order checkout",
    imageFit: "contain",
    imageWidth: 1600,
    imageHeight: 900,
  },
];

export const CUSTOM_SOFTWARE_PROJECTS: ShowcaseProject[] = [
  ...SOFTWARE_PORTFOLIO_PROJECTS.slice(2),
  {
    id: "the-signature-cafe-pos",
    businessName: "The Signature Café",
    industry: "F&B / Café",
    serviceCategory: "Custom Café Management Software",
    description: "Custom café billing, category menu customization, inventory, ingredient logs, stock movement and loyalty management.",
    imageSrc: "/images/portfolio/software/signature-cafe-pos-menu.webp",
    imageAlt: "The Signature Café custom POS menu selection modal with categories and product items",
    imageFit: "contain",
    imageWidth: 1600,
    imageHeight: 764,
  },
];

export const AI_AUTOMATION_PROJECTS: ShowcaseProject[] = [
  {
    id: "aakallki-ai-dashboard",
    businessName: "AI Voice Receptionist Dashboard",
    industry: "Beauty & Wellness",
    serviceCategory: "AI Automation",
    description: "Live AI voice receptionist overview tracking daily appointments, staff availability, bookings and pending reminders.",
    imageSrc: "/images/portfolio/automation/ai-receptionist-dashboard.webp",
    imageAlt: "Aakallki Beauty and Wellness AI voice receptionist dashboard with daily metrics and bookings",
    imageFit: "contain",
  },
  {
    id: "aakallki-call-activity",
    businessName: "Automated Call Activity & Booking Outcomes",
    industry: "Beauty & Wellness",
    serviceCategory: "AI Automation",
    description: "Structured call logs showing caller intent, booking conversion rate, call duration, language and AI summaries.",
    imageSrc: "/images/portfolio/automation/ai-call-activity.webp",
    imageAlt: "AI voice receptionist call activity table with booking rate and conversation summaries",
    imageFit: "contain",
  },
  {
    id: "aakallki-tool-logs",
    businessName: "Workflow & Webhook Execution Logs",
    industry: "Beauty & Wellness",
    serviceCategory: "AI Automation",
    description: "Real-time audit trail of automated availability checks, appointment bookings and webhook tool executions.",
    imageSrc: "/images/portfolio/automation/ai-tool-logs.webp",
    imageAlt: "Automation logs showing caller-context, check-availability, book-appointment and webhook results",
    imageFit: "contain",
  },
  {
    id: "aakallki-appointment-reminder",
    businessName: "Appointment Rescheduling & Reminders",
    industry: "Beauty & Wellness",
    serviceCategory: "AI Automation",
    description: "Automated booking management with staff slot rescheduling, notes and pre-filled WhatsApp confirmation reminders.",
    imageSrc: "/images/portfolio/automation/ai-appointment-reminder.webp",
    imageAlt: "Appointment details screen with slot rescheduling and automated WhatsApp reminder message",
    imageFit: "contain",
  },
];

export const WHATSAPP_CHATBOT_PROJECTS: ShowcaseProject[] = [
  {
    id: "cenexa-chatflow-today",
    businessName: "Live Chat Queue & AI Handling",
    industry: "Retail & Furnishings",
    serviceCategory: "WhatsApp Chatbots",
    description: "Real-time WhatsApp operations board showing AI-handled conversations, payment confirmations and reply queue status.",
    imageSrc: "/images/portfolio/whatsapp/whatsapp-queue-overview.webp",
    imageAlt: "Cenexa Chatflow today overview showing AI handling count and clear reply queue",
    imageFit: "contain",
  },
  {
    id: "cenexa-chatflow-inbox",
    businessName: "Shared WhatsApp Inbox & AI Summary",
    industry: "Retail & Furnishings",
    serviceCategory: "WhatsApp Chatbots",
    description: "Unified customer inbox with AI/team handoff toggle, voice/file transcription, conversation summaries and payment QR actions.",
    imageSrc: "/images/portfolio/whatsapp/whatsapp-ai-inbox.webp",
    imageAlt: "Cenexa Chatflow shared WhatsApp inbox with AI conversation summary and payment status",
    imageFit: "contain",
  },
  {
    id: "cenexa-chatflow-assistant",
    businessName: "AI Assistant Status & Instructions",
    industry: "Retail & Furnishings",
    serviceCategory: "WhatsApp Chatbots",
    description: "Configurable WhatsApp AI assistant studio with live status monitoring, multilingual rules and store-specific instructions.",
    imageSrc: "/images/portfolio/whatsapp/whatsapp-ai-assistant.webp",
    imageAlt: "Cenexa Chatflow AI Assistant configuration screen with live status and store instructions",
    imageFit: "contain",
  },
  {
    id: "cenexa-chatflow-campaigns",
    businessName: "Consent-Based WhatsApp Campaigns",
    industry: "Retail & Furnishings",
    serviceCategory: "WhatsApp Chatbots",
    description: "Approved template broadcast builder for opted-in customer segments with test sends, drafts and queue controls.",
    imageSrc: "/images/portfolio/whatsapp/whatsapp-campaigns.webp",
    imageAlt: "Cenexa Chatflow WhatsApp broadcast campaigns builder with template and audience controls",
    imageFit: "contain",
  },
];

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
