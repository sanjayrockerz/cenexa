import type { MetadataRoute } from "next";
const routes = ["/", "/about", "/services", "/services/website-development", "/services/custom-billing-software", "/services/ai-automation-whatsapp-chatbots", "/services/digital-marketing", "/industries", "/global-presence", "/process", "/faq", "/contact", "/careers", "/privacy", "/terms", "/cookies"];
export default function sitemap(): MetadataRoute.Sitemap { return routes.map((route) => ({ url: `http://localhost:3000${route}`, lastModified: new Date("2026-10-21"), changeFrequency: "monthly", priority: route === "/" ? 1 : .7 })); }
