import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Globe2 } from "lucide-react";
import { markets } from "@/data/site";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero, SectionHeading } from "@/components/site-primitives";
export const metadata: Metadata = { title: "Global Presence | Cenexa Systems", description: "Global reach. Local understanding. Explore the markets Cenexa can support." };
const flags: Record<string, string> = { Singapore: "sg", Malaysia: "my", Thailand: "th", "Sri Lanka": "lk", USA: "us", Canada: "ca", UAE: "ae", Kuwait: "kw", Qatar: "qa", Australia: "au" };
export default function GlobalPresencePage() { return <CorporatePage><PageHero eyebrow="Global Presence" title="Global reach. Local understanding." description="A connected team for businesses working across markets, with room for local context in the way we plan, build and communicate."><Link href="/contact" className="cx-button cx-button--light">Talk about your market <ArrowRight size={15} /></Link></PageHero><section className="cx-content-section cx-container"><div className="cx-world-map"><Globe2 size={96} /><div><p className="cx-eyebrow">11 markets</p><h2>One global view with local conversations.</h2><p>Africa remains a broad regional label until the client confirms which countries to name.</p></div></div><SectionHeading eyebrow="Markets" title="Where the work can meet you."/><div className="cx-market-page-grid">{markets.map((market) => <Link key={market} href={`/contact?market=${encodeURIComponent(market)}`}><span className="cx-market-flag">{flags[market] ? <Image src={`/images/flags/${flags[market]}.png`} alt="" width={28} height={28} /> : "AF"}</span><strong>{market}</strong><ArrowRight size={14} /></Link>)}</div></section><div className="cx-container"><ConsultationCta title="Choose a market and start the conversation." /></div></CorporatePage>; }
