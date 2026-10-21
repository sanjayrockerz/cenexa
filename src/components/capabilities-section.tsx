"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import { AnalyticsCanvas, AppCanvas, BusinessCanvas, WebsiteCanvas } from "./agency-showcase";
import { SectionLabel } from "./ui";

const capabilities = [
  { number: "01", title: "DIGITAL EXPERIENCES", copy: "Websites and storefronts with a clear point of view, built to make the right impression and move people forward.", items: ["Websites", "E-commerce", "Landing pages", "Brand experiences"], visual: <WebsiteCanvas /> },
  { number: "02", title: "APPLICATIONS", copy: "Web, mobile, and custom platforms that turn complicated workflows into products people can actually use.", items: ["Web applications", "Mobile applications", "Custom platforms"], visual: <AppCanvas /> },
  { number: "03", title: "BUSINESS SYSTEMS", copy: "Billing, POS, inventory, dashboards, and automation shaped around the way the business really operates.", items: ["Billing", "POS", "Inventory", "Dashboards", "Automation"], visual: <BusinessCanvas /> },
  { number: "04", title: "GROWTH", copy: "Digital marketing and analytics connected to the product underneath, so attention has somewhere useful to go.", items: ["Digital marketing", "SEO", "Campaigns", "Analytics"], visual: <AnalyticsCanvas /> },
];

export function CapabilitiesSection() {
  const root = useRef<HTMLElement>(null);
  const visuals = useRef<Array<HTMLDivElement | null>>([]);
  const [active, setActive] = useState(0);
  useLayoutEffect(() => {
    if (!root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const panels = visuals.current.filter(Boolean) as HTMLDivElement[];
      gsap.set(panels, { autoAlpha: 0, y: 34, scale: .97 });
      gsap.set(panels[0], { autoAlpha: 1, y: 0, scale: 1 });
      panels.forEach((panel, index) => ScrollTrigger.create({ trigger: panel.parentElement, start: "top 62%", end: "bottom 38%", onEnter: () => { setActive(index); gsap.to(panel, { autoAlpha: 1, y: 0, scale: 1, duration: .55, overwrite: true }); }, onEnterBack: () => { setActive(index); gsap.to(panel, { autoAlpha: 1, y: 0, scale: 1, duration: .55, overwrite: true }); }, onLeave: () => index !== panels.length - 1 && gsap.to(panel, { autoAlpha: 0, y: -24, scale: .98, duration: .35, overwrite: true }), onLeaveBack: () => index !== 0 && gsap.to(panel, { autoAlpha: 0, y: 24, scale: .98, duration: .35, overwrite: true }) }));
    }, root);
    return () => ctx.revert();
  }, []);

  return <section ref={root} id="capabilities" className="capabilities-section border-y border-line bg-paper px-5 py-24 lg:px-10 lg:py-36"><div className="mx-auto grid max-w-7xl gap-16 lg:grid-cols-[.78fr_1.22fr] lg:gap-24"><div className="lg:sticky lg:top-28 lg:h-fit"><SectionLabel>CENEXA CAPABILITIES</SectionLabel><h2 className="max-w-xl text-5xl font-extrabold leading-[.9] tracking-[-.07em] sm:text-7xl">We build the<br /><span className="text-mint">digital layer</span><br />of your business.</h2><p className="mt-7 max-w-md text-base leading-7 text-muted">From first interaction to internal operations, Cenexa designs and engineers digital systems that help businesses work better, sell better, and grow.</p><div className="mt-10 hidden border-t border-line pt-4 font-mono text-[10px] uppercase tracking-[.18em] text-muted lg:block"><span className="text-ink">0{active + 1}</span> / 04 · capability in focus</div></div><div className="space-y-20 lg:space-y-28">{capabilities.map((item, index) => <article key={item.number} className="capability-panel grid gap-8 md:grid-cols-[.72fr_1.28fr] md:items-center"><div><div className={`font-mono text-[10px] uppercase tracking-[.18em] ${active === index ? "text-[#1743b7]" : "text-muted"}`}>{item.number} / {item.title}</div><h3 className="mt-4 text-3xl font-extrabold leading-[.96] tracking-[-.05em] sm:text-5xl">{item.title}</h3><p className="mt-5 text-sm leading-6 text-muted">{item.copy}</p><div className="mt-7 space-y-2 border-t border-line pt-4">{item.items.map((service) => <div key={service} className="flex items-center gap-2 text-xs font-semibold"><span className="h-1.5 w-1.5 rounded-full bg-mint" />{service}</div>)}</div><a href="#work" className="mt-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink transition hover:text-mint">See the visual language <ArrowUpRight size={14} /></a></div><div ref={(node) => { visuals.current[index] = node; }} className="capability-visual rounded-[22px] border border-line bg-white p-3 shadow-soft sm:p-5">{item.visual}</div></article>)}</div></div></section>;
}
