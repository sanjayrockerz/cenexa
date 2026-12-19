import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";
import { MarketingTabs } from "@/components/marketing-tabs";
import { InstagramReelsSection } from "@/components/landing/instagram-reels";
import { serviceHeroVisuals } from "@/data/visual-assets";
import { getWebsitePublicSettings } from "@/lib/data/website-content";
import { buildWhatsAppUrl, configuredWhatsAppNumber, SERVICE_WHATSAPP_MESSAGES } from "@/lib/whatsapp";
import { MessageCircle } from "lucide-react";
export const metadata: Metadata = { title: "Digital Marketing | Cenexa Systems", description: "Shoot, edit, script, manage Meta pages and run Meta ads with a clear content system." };
export default async function Page() {
  const settings = await getWebsitePublicSettings();
  const whatsappUrl = buildWhatsAppUrl(SERVICE_WHATSAPP_MESSAGES["digital-marketing"], configuredWhatsAppNumber(settings.whatsappCountryCode, settings.whatsappNumber));
  return <CorporatePage><PageHero eyebrow="Service / 06" title="Content and campaigns built for attention and action." description="A practical content and growth offering across shooting, editing, scripting, Meta page handling and Meta ads." visual={serviceHeroVisuals["digital-marketing"]}><Link href="/contact" className="cx-button cx-button--light">Plan your next campaign <ArrowRight size={15} /></Link><a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="cx-button cx-button--outline"><MessageCircle size={15} />Ask on WhatsApp</a></PageHero><section className="cx-content-section cx-container"><SectionHeading eyebrow="Five ways to move the work forward" title="From a raw idea to a useful campaign system."/><MarketingTabs /></section><InstagramReelsSection placement="DIGITAL_MARKETING" /><section className="cx-content-section cx-content-section--soft"><div className="cx-container"><div className="cx-story-grid"><div><p className="cx-eyebrow">No invented results</p><h2 className="cx-display-title">Good marketing deserves honest proof.</h2></div><p className="cx-body-large">We describe the service clearly and add verified campaign examples when they are ready to share.</p></div></div></section><div className="cx-container"><ConsultationCta title="Make your content easier to plan and publish." /></div></CorporatePage>;
}
