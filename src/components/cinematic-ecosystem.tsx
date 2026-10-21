"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, MoveDown } from "lucide-react";
import { AnalyticsCanvas, AppCanvas, BillingCanvas, BusinessCanvas, WebsiteCanvas } from "./agency-showcase";
import { SectionLabel } from "./ui";

const states = [
  { key: "website", number: "01", label: "Website", caption: "A clear digital front door." },
  { key: "application", number: "02", label: "Application", caption: "Work, made obvious." },
  { key: "software", number: "03", label: "Software", caption: "The system behind the business." },
  { key: "billing", number: "04", label: "Billing", caption: "Every transaction, accounted for." },
  { key: "analytics", number: "05", label: "Analytics", caption: "Signals worth acting on." },
] as const;

export function CinematicEcosystem() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const layers = useRef<Record<string, HTMLDivElement | null>>({});
  const activeRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    if (!root.current || !stage.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      const items = states.map((item) => layers.current[item.key]).filter(Boolean) as HTMLDivElement[];
      gsap.set(items, { autoAlpha: 0, scale: 0.96, y: 28, rotate: 0 });
      gsap.set(items[0], { autoAlpha: 1, scale: 1, y: 0 });
      if (reduced) {
        gsap.set(items, { autoAlpha: 0 });
        gsap.set(items[0], { autoAlpha: 1, clearProps: "all" });
        return;
      }
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: { id: "ecosystem-scroll", trigger: root.current, pin: stage.current, start: "top top", end: window.innerWidth < 640 ? "+=1500" : "+=2300", scrub: 1, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: (self) => { const index = Math.min(states.length - 1, Math.floor(self.progress * states.length)); setActive(index); if (activeRef.current) activeRef.current.textContent = `${states[index].number} / ${states[index].label}`; } } });
      for (let i = 1; i < items.length; i += 1) {
        tl.to(items[i - 1], { autoAlpha: 0, scale: 0.94, y: -22, rotate: i % 2 ? -1.5 : 1.5, duration: 0.8 })
          .to(items[i], { autoAlpha: 1, scale: 1, y: 0, rotate: 0, duration: 0.9 }, "<0.3");
      }
      tl.to(stage.current, { backgroundColor: "#eaf2ff", duration: 0.6 }, "<0.15");
    }, root);
    return () => ctx.revert();
  }, []);

  const jumpTo = (index: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const trigger = ScrollTrigger.getById("ecosystem-scroll");
    if (trigger) window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * (index / (states.length - 1)), behavior: "smooth" });
  };

  return <section ref={root} id="solutions" className="ecosystem-root relative bg-[#f7fbff] text-ink"><div ref={stage} className="ecosystem-stage relative min-h-screen overflow-hidden"><div className="ecosystem-grid pointer-events-none absolute inset-0" /><div className="mx-auto grid min-h-screen max-w-7xl items-center gap-8 px-5 py-20 lg:grid-cols-[.62fr_1.38fr] lg:gap-20 lg:px-10"><div className="relative z-20 self-center"><SectionLabel>CENEXA ECOSYSTEM</SectionLabel><h2 className="max-w-xl text-5xl font-extrabold leading-[.9] tracking-[-.07em] sm:text-7xl">From idea<br /><span className="text-[#8fb4ff]">to impact.</span></h2><p className="mt-7 max-w-md text-base leading-7 text-ink/60">We take ideas from concept to complete digital ecosystems that work, scale, and grow.</p><div className="mt-10 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.18em] text-ink/45"><MoveDown size={14} className="text-mint" /> Scroll to transform one system</div><div className="mt-12 hidden border-t border-ink/10 pt-4 lg:block"><span className="font-mono text-[10px] uppercase tracking-[.18em] text-ink/40">Now showing / </span><span ref={activeRef} className="font-mono text-[10px] uppercase tracking-[.18em] text-mint">01 / Website</span></div></div>
      <div className="relative z-10 flex min-h-[560px] items-center justify-center lg:min-h-[680px]"><div className="ecosystem-orbit absolute h-[480px] w-[480px] rounded-full border border-mint/10 sm:h-[610px] sm:w-[610px]" /><div className="ecosystem-orbit ecosystem-orbit--inner absolute h-[320px] w-[320px] rounded-full border border-ink/10 sm:h-[420px] sm:w-[420px]" /><div className="ecosystem-frame relative h-[360px] w-full max-w-[680px] sm:h-[440px] lg:h-[500px]"><div className="absolute -inset-3 rounded-[28px] border border-ink/10 bg-white/70 shadow-[0_30px_100px_rgba(0,0,0,.28)]" />{states.map((item) => <div key={item.key} ref={(node) => { layers.current[item.key] = node; }} className="ecosystem-layer absolute inset-2 flex items-center justify-center rounded-[20px] bg-[#f5f7f6] p-3 sm:inset-5 sm:p-5">{item.key === "website" && <WebsiteCanvas />}{item.key === "application" && <AppCanvas />}{item.key === "software" && <BusinessCanvas />}{item.key === "billing" && <BillingCanvas />}{item.key === "analytics" && <AnalyticsCanvas />}</div>)}<div className="absolute -bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] uppercase tracking-[.24em] text-ink/35">one system / many useful surfaces</div></div></div></div><div className="absolute bottom-0 left-0 right-0 z-30 border-t border-ink/10 px-5 py-4 lg:px-10"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4"><span className="font-mono text-[9px] uppercase tracking-[.18em] text-ink/35">01 / 05</span><div className="grid flex-1 grid-cols-5 gap-1 sm:max-w-2xl">{states.map((item, index) => <button key={item.key} type="button" onClick={() => jumpTo(index)} aria-label={`Show ${item.label} ecosystem state`} className={`ecosystem-step border-t pt-3 text-left font-mono text-[9px] uppercase tracking-[.12em] transition ${active === index ? "border-mint text-mint" : "border-ink/20 text-ink/40 hover:border-ink/50 hover:text-ink/70"}`}><span>{item.number}</span><span className="ml-1 hidden sm:inline">{item.label}</span></button>)}</div><span className="hidden items-center gap-2 font-mono text-[9px] uppercase tracking-[.18em] text-ink/35 sm:flex">Explore <ArrowRight size={12} /></span></div></div></div></section>;
}
