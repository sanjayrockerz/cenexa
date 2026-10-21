"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, BarChart3, Bot, FileText, Layers3, MessageCircle, Monitor, ReceiptText } from "lucide-react";
import { services } from "@/data/site";

const icons = [Monitor, Layers3, ReceiptText, Bot, MessageCircle, BarChart3];

export function LandingEcosystem() {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-ecosystem-card]");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) { gsap.set(cards, { clearProps: "all" }); return; }
      gsap.set(cards, { opacity: .18, y: 35, scale: .9, rotate: 0 });
      const timeline = gsap.timeline({ defaults: { ease: "power2.out" }, scrollTrigger: { trigger: root.current, start: "top top", end: "+=1450", scrub: 1, pin: true, anticipatePin: 1, invalidateOnRefresh: true } });
      cards.forEach((card, index) => timeline.to(card, { opacity: 1, y: 0, scale: 1, rotate: index % 2 ? 1 : -1, duration: .7 }, index === 0 ? 0 : "+=.16"));
      timeline.to(cards, { y: (index) => index % 2 ? -16 : 14, duration: .7, stagger: .04 });
      return () => timeline.kill();
    }, root);
    return () => ctx.revert();
  }, []);
  return <section ref={root} className="landing-ecosystem" aria-labelledby="ecosystem-title"><div className="cx-container landing-ecosystem__layout"><div className="landing-ecosystem__copy"><p className="landing-kicker">Cenexa ecosystem</p><h2 id="ecosystem-title">One connected team.<br /><em>Six useful surfaces.</em></h2><p>Scroll through the capabilities that can move your business forward. Each surface has its own route, scope and next step.</p><div className="landing-ecosystem__progress"><span>01</span><i /><span>06</span></div></div><div className="landing-ecosystem__stage">{services.map((service, index) => { const Icon = icons[index]; return <Link key={service.slug} href={`/services/${service.slug}`} data-ecosystem-card className={`ecosystem-card ecosystem-card--${index + 1}`}><div className="ecosystem-card__top"><span>0{index + 1}</span><ArrowUpRight size={17} /></div><div className="ecosystem-card__icon"><Icon size={25} /></div><strong>{service.title.replace(" for Industry", "")}</strong><p>{service.shortDescription}</p><ServicePreview index={index} /></Link>; })}</div></div></section>;
}

function ServicePreview({ index }: { index: number }) {
  if (index === 0) return <div className="ecosystem-preview ecosystem-preview--browser"><span /><b /><i /></div>;
  if (index === 1) return <div className="ecosystem-preview ecosystem-preview--dashboard"><span /><span /><span /><span /></div>;
  if (index === 2) return <div className="ecosystem-preview ecosystem-preview--billing"><FileText size={16} /><span /><ReceiptText size={16} /></div>;
  if (index === 3) return <div className="ecosystem-preview ecosystem-preview--automation"><Bot size={17} /><i /><Layers3 size={17} /><i /><BarChart3 size={17} /></div>;
  if (index === 4) return <div className="ecosystem-preview ecosystem-preview--chat"><MessageCircle size={17} /><span /><span /></div>;
  return <div className="ecosystem-preview ecosystem-preview--bars"><i /><i /><i /><i /><i /></div>;
}
