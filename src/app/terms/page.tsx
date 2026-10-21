import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { MissingContent, PageHero } from "@/components/site-primitives";
export const metadata: Metadata = { title: "Terms of Use | Cenexa Systems", description: "Terms of use draft status for Cenexa Systems." };
export default function TermsPage() { return <CorporatePage><PageHero eyebrow="Legal / Terms" title="Terms of Use." description="A readable terms page is reserved here for client-approved legal text." /><section className="cx-content-section cx-container cx-narrow"><MissingContent title="Client-approved legal text required" description="Terms must be supplied or reviewed by a qualified professional before launch. No legal assurance is implied by this draft status." /></section></CorporatePage>; }
