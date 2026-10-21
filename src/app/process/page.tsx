import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { processSteps } from "@/data/site";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero } from "@/components/site-primitives";
export const metadata: Metadata = { title: "How We Work | Cenexa Systems", description: "A five-step process from discovery to long-term growth and support." };
export default function ProcessPage() { return <CorporatePage><PageHero eyebrow="How we work" title="A simple process, from first call to long-term growth." description="Clear scope, useful checkpoints and a shared understanding of what happens next."><Link href="/contact" className="cx-button cx-button--light">Start with a consultation <ArrowRight size={15} /></Link></PageHero><section className="cx-content-section cx-container"><ol className="cx-process-page-list">{processSteps.map(([title, copy], index) => <li key={title}><span>0{index + 1}</span><div><p className="cx-eyebrow">Step 0{index + 1}</p><h2>{title}</h2><p>{copy}</p></div></li>)}</ol></section><div className="cx-container"><ConsultationCta /></div></CorporatePage>; }
