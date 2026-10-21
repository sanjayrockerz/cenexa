import type { Metadata } from "next";
import { CorporatePage } from "@/components/corporate-page";
import { MissingContent, PageHero } from "@/components/site-primitives";
export const metadata: Metadata = { title: "Privacy Policy | Cenexa Systems", description: "Privacy policy draft status for Cenexa Systems." };
export default function PrivacyPage() { return <CorporatePage><PageHero eyebrow="Legal / Privacy" title="Privacy Policy." description="A readable policy page is reserved here for the client-approved legal text." /><section className="cx-content-section cx-container cx-narrow"><MissingContent title="Client-approved legal text required" description="This page is clearly marked as pending because legal assurances and review status must not be invented. Replace this dependency with approved text before launch." /></section></CorporatePage>; }
