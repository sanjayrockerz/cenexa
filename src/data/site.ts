export const internationalMarkets = [
  { name: "Singapore", code: "SG", flagSrc: "/images/flags/sg.svg" },
  { name: "Malaysia", code: "MY", flagSrc: "/images/flags/my.svg" },
  { name: "Thailand", code: "TH", flagSrc: "/images/flags/th.svg" },
  { name: "Sri Lanka", code: "LK", flagSrc: "/images/flags/lk.svg" },
  { name: "USA", code: "US", flagSrc: "/images/flags/us.svg" },
  { name: "Canada", code: "CA", flagSrc: "/images/flags/ca.svg" },
  { name: "South Africa", code: "ZA", flagSrc: "/images/flags/za.svg" },
  { name: "UAE", code: "AE", flagSrc: "/images/flags/ae.svg" },
  { name: "Kuwait", code: "KW", flagSrc: "/images/flags/kw.svg" },
  { name: "Qatar", code: "QA", flagSrc: "/images/flags/qa.svg" },
  { name: "Australia", code: "AU", flagSrc: "/images/flags/au.svg" },
] as const;

export const markets = internationalMarkets.map(({ name }) => name);

export const services = [
  {
    slug: "website-development",
    number: "01",
    title: "Website Development",
    shortDescription: "Corporate websites, e-commerce, landing pages and more.",
    description: "Fast, modern and search-friendly websites that look great on every screen and turn visitors into customers.",
    eyebrow: "Websites",
    icon: "window",
  },
  {
    slug: "custom-billing-software",
    number: "02",
    title: "Custom & Billing Software",
    shortDescription: "Tailored industry software, GST billing, invoicing and inventory.",
    description: "Purpose-built business software, invoicing and stock control designed around the way your team actually works.",
    eyebrow: "Software + billing",
    icon: "layers",
  },
  {
    slug: "ai-automation-whatsapp-chatbots",
    number: "03",
    title: "AI Automation & WhatsApp Chatbots",
    shortDescription: "Workflow automation, WhatsApp chatbots, lead qualification and support.",
    description: "Automate repetitive tasks, qualify leads and handle customer conversations 24/7 with AI workflows and WhatsApp chatbots.",
    eyebrow: "Automation + chatbots",
    icon: "spark",
  },
  {
    slug: "digital-marketing",
    number: "04",
    title: "Digital Marketing",
    shortDescription: "Shoot, edit, script, manage Meta pages and run ads.",
    description: "From shooting and editing to scripting, Meta page handling and Meta ads. We create content and campaigns that bring sales.",
    eyebrow: "Content + growth",
    icon: "chart",
  },
] as const;

export const industries = [
  ["Retail and wholesale", "Billing, stock control and online catalogues."],
  ["Restaurants and cafés", "Billing, WhatsApp ordering and Meta ads for footfall."],
  ["Healthcare and clinics", "Appointment booking, patient records and WhatsApp reminders."],
  ["Education and training", "Admissions, fees, student management and enquiry automation."],
  ["Real estate", "Lead capture, property showcases and Meta lead ads."],
  ["Travel and hospitality", "Booking sites, chatbots and social media content."],
  ["Manufacturing and distribution", "Inventory, order tracking and reporting."],
  ["Beauty, fitness and services", "Bookings, memberships and Instagram growth."],
] as const;

export const reasons = [
  ["One partner for tech and marketing", "Build the system and bring the customers with one connected team."],
  ["Global experience, local understanding", "We work with businesses across Asia, the Middle East, Africa, North America and Australia."],
  ["Built around your business", "No one-size-fits-all templates. We start with the way your team works."],
  ["Clear communication", "Regular updates, honest timelines and simple language at every stage."],
  ["Support after launch", "We stay with you after go-live so the work keeps getting better."],
] as const;

export const processSteps = [
  ["Discover", "We listen to your goals, customers and challenges in a free consultation."],
  ["Plan", "We share a clear scope, timeline and price before work starts."],
  ["Design and build", "We create designs, scripts or workflows, and build with regular previews."],
  ["Launch", "We test thoroughly, go live and train your team."],
  ["Grow and support", "We monitor, improve and support you as you scale."],
] as const;

export const whatsappDisplay = "9994981576";

