import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Building2, GraduationCap, HeartPulse, Hotel, MapPinned, Scissors, ShoppingBag, Utensils } from "lucide-react";
import { industries } from "@/data/site";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";
import { pageHeroVisuals } from "@/data/visual-assets";
export const metadata: Metadata = { title: "Industries | Cenexa Systems", description: "Practical digital systems and marketing capabilities for the industries Cenexa can support." };
const icons = [ShoppingBag, Utensils, HeartPulse, GraduationCap, Building2, Hotel, MapPinned, Scissors];
export default function IndustriesPage() { return <CorporatePage><PageHero eyebrow="Industries" title="Technology that understands the work behind the industry." description="We do not assume every business works the same way. We start with the operational detail, customer journey and growth opportunity in front of you." visual={pageHeroVisuals.industries}><Link href="/contact" className="cx-button cx-button--light">Discuss your industry <ArrowUpRight size={15} /></Link></PageHero><section className="cx-content-section cx-container"><SectionHeading eyebrow="Where we can help" title="Built around business problems, not generic sectors."/><div className="cx-industry-page-grid">{industries.map(([title, copy], index) => { const Icon = icons[index]; return <article key={title}><div className="cx-industry-icon"><Icon size={22} /></div><p className="cx-eyebrow">Industry / 0{index + 1}</p><h2>{title}</h2><p>{copy}</p><Link href="/services">See relevant services <ArrowUpRight size={14} /></Link></article>; })}</div></section><div className="cx-container"><ConsultationCta title="Tell us how your business works." /></div></CorporatePage>; }
