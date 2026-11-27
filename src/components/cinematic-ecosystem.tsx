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

  return (
    <section ref={root} id="solutions" className="ecosystem-root relative bg-[#f4f8fe] text-[#0d2240] py-16 md:py-20 border-b border-blue-100">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-blue-200/60 mb-10">
          <div>
            <SectionLabel>CENEXA ECOSYSTEM</SectionLabel>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0d2240] mt-3">
              From idea <span className="text-[#124BFF]">to impact.</span>
            </h2>
          </div>
          <p className="max-w-xl text-base text-slate-600 leading-relaxed">
            A website, internal system, customer conversation and campaign should make sense as parts of the same business.
            We connect the pieces around the way your team actually works.
          </p>
        </div>

        {/* Product Demonstration Label */}
        <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span>Product Demonstration · Illustrative Agency Workspace (Demonstration Data)</span>
        </div>

        {/* Dashboard Preview Frame */}
        <div className="relative rounded-2xl border border-blue-200/80 bg-white p-4 md:p-6 shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">••• Cenexa / Workspace</span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">Interactive Preview</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              {active === 0 && <WebsiteCanvas />}
              {active === 1 && <AppCanvas />}
              {active === 2 && <BusinessCanvas />}
              {active === 3 && <BillingCanvas />}
              {active === 4 && <AnalyticsCanvas />}
            </div>

            <div className="lg:col-span-4 flex flex-col gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                Ecosystem Surfaces
              </span>
              {states.map((item, index) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActive(index)}
                  className={`p-3 rounded-xl text-left border transition-all flex items-center justify-between ${
                    active === index
                      ? "bg-blue-50 border-[#124BFF] text-[#124BFF] font-bold shadow-xs"
                      : "bg-slate-50/60 border-slate-200 text-slate-600 hover:bg-white"
                  }`}
                >
                  <div>
                    <span className="font-mono text-xs opacity-60 mr-2">{item.number}</span>
                    <span className="text-sm">{item.label}</span>
                  </div>
                  <ArrowRight size={14} className={active === index ? "text-[#124BFF]" : "text-slate-300"} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
