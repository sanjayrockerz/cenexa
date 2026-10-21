import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { MissingContent, PageHero } from "@/components/site-primitives";
export const metadata: Metadata = { title: "Cookies | Cenexa Systems", description: "Cookie notice and consent behavior for Cenexa Systems." };
export default function CookiesPage() { return <CorporatePage><PageHero eyebrow="Legal / Cookies" title="Cookie Notice." description="The consent interface is active; the final policy language and analytics configuration remain client dependencies." /><section className="cx-content-section cx-container cx-narrow"><MissingContent title="Policy text and tracking IDs required" description="Only essential frontend behavior is present. Analytics and Meta Pixel should not be loaded until the client supplies the IDs, policy language and consent requirements." /></section></CorporatePage>; }
