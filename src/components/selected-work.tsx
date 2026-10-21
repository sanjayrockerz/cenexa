"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import { AnalyticsCanvas, AppCanvas, BusinessCanvas, WebsiteCanvas } from "./agency-showcase";
import { SectionLabel } from "./ui";

const projects = [
  { number: "01", category: "DIGITAL COMMERCE", title: "A digital storefront with somewhere to go.", copy: "Category showcase · Website + commerce", visual: <WebsiteCanvas />, tone: "work-tone--mint" },
  { number: "02", category: "BUSINESS SOFTWARE", title: "The operating layer behind the storefront.", copy: "Category showcase · Dashboard + billing", visual: <BusinessCanvas />, tone: "work-tone--blue" },
  { number: "03", category: "DIGITAL EXPERIENCE", title: "A product people can enter and understand.", copy: "Category showcase · Web application", visual: <AppCanvas />, tone: "work-tone--violet" },
  { number: "04", category: "DIGITAL GROWTH", title: "A growth system you can read.", copy: "Category showcase · Marketing + analytics", visual: <AnalyticsCanvas />, tone: "work-tone--gold" },
];

export function SelectedWork() {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => { gsap.utils.toArray<HTMLElement>(".work-case").forEach((item) => { const visual = item.querySelector<HTMLElement>(".work-case__visual"); const meta = item.querySelector<HTMLElement>(".work-case__meta"); gsap.fromTo(visual, { scale: .9, autoAlpha: .35 }, { scale: 1, autoAlpha: 1, ease: "none", scrollTrigger: { trigger: item, start: "top 85%", end: "center 48%", scrub: 1 } }); gsap.fromTo(meta, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: "power2.out", scrollTrigger: { trigger: item, start: "top 68%", end: "top 48%", scrub: 1 } }); }); }, root);
    return () => ctx.revert();
  }, []);
  return <section ref={root} id="work" className="selected-work border-y border-line bg-[#f2f4f3] px-5 py-24 lg:px-10 lg:py-36"><div className="mx-auto max-w-7xl"><div className="mb-16 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div><SectionLabel>SELECTED WORK / DIRECTIONS</SectionLabel><h2 className="max-w-3xl text-5xl font-extrabold leading-[.9] tracking-[-.07em] sm:text-7xl">Large ideas.<br /><span className="text-muted">Useful outcomes.</span></h2></div><p className="max-w-xs text-sm leading-6 text-muted sm:text-right">Category-based showcases built from the product language Cenexa works in. No fabricated client claims.</p></div><div className="space-y-24 lg:space-y-36">{projects.map((project) => <article key={project.number} className="work-case grid gap-8 lg:grid-cols-[.37fr_1fr] lg:items-end"><div className="work-case__meta max-w-sm"><div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.18em] text-muted"><span className="text-ink">{project.number}</span>{project.category}</div><h3 className="mt-5 text-3xl font-extrabold leading-[.96] tracking-[-.05em] sm:text-5xl">{project.title}</h3><p className="mt-5 text-xs uppercase tracking-widest text-muted">{project.copy}</p><a href="#contact" className="mt-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest">Explore direction <ArrowUpRight size={14} /></a></div><div className={`work-case__visual rounded-[26px] p-3 sm:p-5 ${project.tone}`}><div className="rounded-[18px] bg-white/60 p-2 sm:p-4">{project.visual}</div></div></article>)}</div></div></section>;
}
