"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  Bot,
  ChartNoAxesCombined,
  Code2,
  LayoutTemplate,
  MessageCircle,
  ReceiptText,
} from "lucide-react";

const marketFlags = [
  ["Singapore", "🇸🇬"], ["Malaysia", "🇲🇾"], ["Thailand", "🇹🇭"],
  ["Sri Lanka", "🇱🇰"], ["USA", "🇺🇸"], ["Canada", "🇨🇦"],
  ["Africa", "🌍"], ["UAE", "🇦🇪"], ["Kuwait", "🇰🇼"],
  ["Qatar", "🇶🇦"], ["Australia", "🇦🇺"],
] as const;

const services = [
  { key: "website", title: "Website development", icon: LayoutTemplate },
  { key: "software", title: "Custom software", icon: Code2 },
  { key: "billing", title: "Billing software", icon: ReceiptText },
  { key: "automation", title: "AI automation", icon: Bot },
  { key: "whatsapp", title: "WhatsApp chatbot", icon: MessageCircle },
  { key: "marketing", title: "Digital marketing", icon: ChartNoAxesCombined },
] as const;

const phases = ["Line art", "Activation", "Services", "Global", "Markets", "Settled"];

/** One non-pinned timeline coordinates the visual scene. The DOM remains complete without JS. */
export function HomepageVisual() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const character = element.querySelector<HTMLElement>("[data-scene-character]");
      const stage = element.querySelector<HTMLElement>(".cenexa-scene__stage");
      const color = element.querySelector<SVGElement>("[data-character-color]");
      const lineArt = element.querySelector<SVGElement>("[data-character-line]");
      const globe = element.querySelector<HTMLElement>("[data-scene-globe]");
      const cards = gsap.utils.toArray<HTMLElement>("[data-scene-card]", element);
      const markets = element.querySelector<HTMLElement>("[data-scene-markets]");
      const progress = element.querySelector<HTMLElement>("[data-scene-progress]");
      if (!character || !stage || !color || !lineArt || !globe || !markets || !progress) return;

      // The destination design opens on the complete, readable composition.
      // Scroll still adds a restrained reveal, but never leaves the first view unfinished.
      gsap.set(color, { opacity: 1 });
      gsap.set(lineArt, { opacity: 0.08 });
      gsap.set(globe, { opacity: 0.82, scale: 0.98, transformOrigin: "50% 50%" });
      gsap.set(cards, { opacity: 1, y: 0, rotate: 0 });
      gsap.set(markets, { opacity: 1, y: 0 });

      const timeline = gsap.timeline({
        defaults: { ease: "power1.inOut" },
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (trigger) => {
            progress.setAttribute("aria-valuenow", String(Math.round(trigger.progress * 100)));
            progress.style.setProperty("--scene-progress", `${trigger.progress * 100}%`);
          },
        },
      });

      timeline
        .addLabel("lineArt", 0)
        .addLabel("characterActivation", 0.8)
        .to(color, { opacity: 1, duration: 1.1 }, "characterActivation")
        .to(lineArt, { opacity: 0.08, duration: 1.1 }, "characterActivation")
        .to(character, { y: -7, duration: 1.1 }, "characterActivation")
        .addLabel("serviceAssembly", 1.7)
        .to(cards, { opacity: 1, y: 0, rotate: 0, duration: 1.1, stagger: 0.06 }, "serviceAssembly")
        .addLabel("globeReveal", 2.65)
        .to(globe, { opacity: 1, scale: 1, duration: 1 }, "globeReveal")
        .addLabel("marketActivation", 3.55)
        .to(markets, { opacity: 1, y: 0, duration: 0.8 }, "marketActivation")
        .addLabel("sceneRelease", 4.3)
        .to(character, { y: 0, duration: 0.65 }, "sceneRelease");

      const fontsReady = document.fonts?.ready;
      if (fontsReady) fontsReady.then(() => { if (element.isConnected) ScrollTrigger.refresh(); });
    }, element);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} className="cenexa-scene" aria-label="Cenexa services and global markets">
      <div className="cenexa-scene__stage">
        <div className="cenexa-scene__wash" aria-hidden="true" />
        <div className="cenexa-scene__orbit cenexa-scene__orbit--outer" aria-hidden="true" />
        <div className="cenexa-scene__orbit cenexa-scene__orbit--inner" aria-hidden="true" />
        <div className="cenexa-scene__globe" data-scene-globe aria-hidden="true">
          <svg viewBox="0 0 320 230" role="presentation" focusable="false">
            <defs>
              <linearGradient id="cenexa-globe" x1=".12" y1=".08" x2=".86" y2=".94">
                <stop stopColor="#d7ebff" /><stop offset=".5" stopColor="#8ec1ff" /><stop offset="1" stopColor="#246bfe" />
              </linearGradient>
              <clipPath id="cenexa-globe-clip"><ellipse cx="160" cy="112" rx="145" ry="94" /></clipPath>
            </defs>
            <ellipse cx="160" cy="112" rx="145" ry="94" fill="url(#cenexa-globe)" />
            <g clipPath="url(#cenexa-globe-clip)" fill="#f8fcff" fillOpacity=".86">
              <path d="m56 51 17-10 22 2 10 13-8 12 8 8-10 15-20 2-9 17-14-4-4-16-10-11 5-16-9-8zM98 102l19 7 13 17-6 18-9 23-12 20-11-5 2-21-9-17 4-20zM144 47l16-9 19 5 9 13-6 10 6 9-11 8-16-7-14 5-10-11zM180 82l25-13 28 4 22 14 7 18-11 13-21-5-13 12-17-7-8 12-17-12 3-15-15-8zM213 132l18 1 15 15-8 19-17 7-13-14zM260 166l18 2 9 13-11 11-16-6z" />
            </g>
            <ellipse cx="160" cy="112" rx="145" ry="94" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
            <ellipse cx="160" cy="112" rx="80" ry="94" fill="none" stroke="#fff" strokeOpacity=".48" />
            <path d="M18 112h284M36 72h248M36 152h248" stroke="#fff" strokeOpacity=".4" />
          </svg>
        </div>
        <div className="cenexa-scene__character" data-scene-character aria-hidden="true">
          <CharacterIllustration />
        </div>
        <div className="cenexa-scene__cards">
          {services.map(({ key, title, icon: Icon }, index) => (
            <article className={`cenexa-product-card cenexa-product-card--${key}`} data-scene-card key={key} aria-label={title}>
              <header><span className="cenexa-product-card__icon"><Icon aria-hidden="true" /></span><span>{title}</span><ArrowUpRight aria-hidden="true" className="cenexa-product-card__arrow" /></header>
              <ProductPreview kind={key} />
              <span className="cenexa-product-card__index">0{index + 1} / CENEXA SYSTEMS</span>
            </article>
          ))}
        </div>
        <div className="cenexa-scene__technical" aria-hidden="true"><span>TECHNOLOGY</span><i /><span>MARKETING</span><i /><span>GLOBAL GROWTH</span></div>
      </div>
      <section id="markets" aria-label="Markets served" className="cenexa-scene__markets" data-scene-markets>
        <div className="cenexa-scene__markets-heading"><span>Serving businesses across</span><strong>11 markets</strong></div>
        <ul>{marketFlags.map(([market, flag]) => <li key={market}><span aria-hidden="true">{market === "Africa" ? <img src="/images/flags/africa.svg" alt="" className="inline-block h-3.5 w-5 rounded-[2px] object-cover align-middle" /> : flag}</span>{market}</li>)}</ul>
      </section>
      <div className="cenexa-scene__navigator" aria-label="Hero scene progress">
        <div className="cenexa-scene__phase-list" aria-hidden="true">{phases.map((phase) => <span key={phase}>{phase}</span>)}</div>
        <div className="cenexa-scene__progress-track" role="progressbar" aria-label="Cinematic hero scene progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} data-scene-progress><span /></div>
      </div>
    </div>
  );
}

function ProductPreview({ kind }: { kind: (typeof services)[number]["key"] }) {
  if (kind === "website") return <div className="product-preview product-preview--website"><div className="preview-browser"><i /><i /><i /><span>cenexa.site</span></div><div className="preview-web-hero"><b>Ideas built<br />for growth.</b><span>Thoughtful digital experiences</span><i>Explore</i></div><div className="preview-web-row"><i /><i /><i /></div></div>;
  if (kind === "software") return <div className="product-preview product-preview--software"><aside><b>CS</b><i /><i /><i /><i /></aside><div><header><b>Overview</b><i>•••</i></header><div className="preview-stat-row"><i /><i /><i /></div><div className="preview-chart">{[32, 55, 42, 70, 50, 82, 61, 94].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><div className="preview-table"><i /><i /><i /></div></div></div>;
  if (kind === "billing") return <div className="product-preview product-preview--billing"><div className="preview-invoice-head"><span>INVOICE</span><b>Payment received</b></div><div className="preview-invoice-lines"><i /><i /><i /></div><div className="preview-invoice-total"><span>Invoice summary</span><b>View details</b></div></div>;
  if (kind === "automation") return <div className="product-preview product-preview--automation"><div><i>01</i><span><b>New enquiry</b><small>Trigger</small></span></div><em>↓</em><div><i>02</i><span><b>Qualify request</b><small>AI workflow</small></span></div><em>↓</em><div><i>03</i><span><b>Team notified</b><small>Complete</small></span></div></div>;
  if (kind === "whatsapp") return <div className="product-preview product-preview--whatsapp"><div className="preview-chat-head"><i>CS</i><span><b>Cenexa support</b><small>Replies when available</small></span></div><p>Hello! How can we help your business today?</p><p className="preview-chat-reply">I’d like to learn more.</p><div className="preview-chat-actions"><i>Services</i><i>Talk to our team</i></div></div>;
  return <div className="product-preview product-preview--marketing"><div className="preview-campaign-head"><span><b>Campaign overview</b><small>Illustrative interface</small></span><i>Active</i></div><div className="preview-campaign-metrics"><i /><i /><i /></div><div className="preview-campaign-chart">{[30, 43, 38, 61, 53, 78, 68, 94, 76].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><div className="preview-social"><i>f</i><i>◎</i><i>▶</i><span>Content · Creative · Campaigns</span></div></div>;
}

function CharacterIllustration() {
  return <svg viewBox="0 0 330 440" className="h-full w-full" fill="none" role="presentation" focusable="false">
    <defs>
      <linearGradient id="cenexa-suit" x1="70" y1="120" x2="270" y2="410" gradientUnits="userSpaceOnUse"><stop stopColor="#a9d1ff" /><stop offset=".48" stopColor="#246bfe" /><stop offset="1" stopColor="#1743b7" /></linearGradient>
      <linearGradient id="cenexa-visor" x1="104" y1="55" x2="226" y2="151" gradientUnits="userSpaceOnUse"><stop stopColor="#193c72" /><stop offset="1" stopColor="#0c244a" /></linearGradient>
      <linearGradient id="cenexa-face" x1="125" y1="82" x2="220" y2="160" gradientUnits="userSpaceOnUse"><stop stopColor="#ffd8bd" /><stop offset="1" stopColor="#e89b7a" /></linearGradient>
    </defs>
    <g data-character-color>
    <ellipse cx="165" cy="421" rx="103" ry="14" fill="#246bfe" fillOpacity=".18" />
    <path d="M108 91c0-48 25-72 59-72s59 24 59 72v24H108V91Z" fill="#1743b7" stroke="#143765" strokeWidth="4" />
    <path d="M105 89c5-36 28-57 62-57s57 21 62 57" stroke="#75adff" strokeWidth="13" strokeLinecap="round" />
    <path d="M110 82c13-32 32-45 57-45s44 13 57 45v36H110V82Z" fill="url(#cenexa-visor)" stroke="#143765" strokeWidth="4" />
    <path d="M123 95c11-16 25-24 42-24s31 8 42 24" stroke="#9fcbff" strokeWidth="5" strokeLinecap="round" />
    <circle cx="109" cy="103" r="17" fill="#ffbd48" stroke="#fff" strokeWidth="5" /><circle cx="221" cy="103" r="17" fill="#ffbd48" stroke="#fff" strokeWidth="5" />
    <path d="M75 144c14-24 41-37 90-37s76 13 90 37l39 108-32 17-27-57 14 139H81l14-139-27 57-32-17 39-108Z" fill="url(#cenexa-suit)" stroke="#1743b7" strokeWidth="4" strokeLinejoin="round" />
    <path d="M112 166c15 18 33 27 53 27s38-9 53-27" stroke="#fff" strokeOpacity=".72" strokeWidth="6" strokeLinecap="round" />
    <path d="M111 236h108M115 259h100" stroke="#d8eaff" strokeOpacity=".9" strokeWidth="7" strokeLinecap="round" />
    <rect x="142" y="289" width="46" height="36" rx="9" fill="#eaf3ff" stroke="#fff" strokeWidth="4" />
    <path d="M37 164 15 260c-3 12 5 23 17 24l22 2 27-104M293 164l22 96c3 12-5 23-17 24l-22 2-27-104" fill="url(#cenexa-suit)" stroke="#1743b7" strokeWidth="4" />
    <path d="M69 168c14-15 28-21 43-23M261 168c-14-15-28-21-43-23" stroke="#c5dfff" strokeWidth="9" strokeLinecap="round" />
    <g><path d="M147 117c5 3 10 4 18 4s13-1 18-4" stroke="#ffbd48" strokeWidth="4" strokeLinecap="round" /><path d="M126 344h78" stroke="#8fc2ff" strokeWidth="3" strokeLinecap="round" /></g>
    <path d="M75 144c14-24 41-37 90-37s76 13 90 37l39 108-32 17-27-57 14 139H81l14-139-27 57-32-17 39-108Z" stroke="#142f59" strokeOpacity=".42" strokeWidth="2" />
    </g>
    <g data-character-line opacity=".18" stroke="#142f59" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M108 91c0-48 25-72 59-72s59 24 59 72v27H104V91Z" fill="none" />
      <path d="M110 82c13-32 32-45 57-45s44 13 57 45v36H110V82Z" fill="none" />
      <path d="M75 144c14-24 41-37 90-37s76 13 90 37l39 108-32 17-27-57 14 139H81l14-139-27 57-32-17 39-108Z" fill="none" />
      <path d="M37 164 15 260c-3 12 5 23 17 24l22 2 27-104M293 164l22 96c3 12-5 23-17 24l-22 2-27-104" fill="none" />
      <path d="M112 166c15 18 33 27 53 27s38-9 53-27" />
      <path d="M111 236h108M115 259h100" />
    </g>
  </svg>;
}

export function CapabilityVisual({ kind }: { kind: "website" | "software" | "billing" | "automation" | "marketing" }) {
  const labels = {
    website: ["Clear digital experiences", "Websites, landing pages and online catalogues."],
    software: ["Systems that fit", "Dashboards, portals and tools around your workflow."],
    billing: ["Business control", "Billing, inventory and reporting in one view."],
    automation: ["Faster responses", "AI and conversations that keep work moving."],
    marketing: ["Growth you can read", "Content and Meta campaigns connected to action."],
  }[kind];
  const Icon = { website: LayoutTemplate, software: Code2, billing: ReceiptText, automation: Bot, marketing: ChartNoAxesCombined }[kind];
  return <div className="grid min-h-[210px] grid-cols-[auto_1fr] gap-4 rounded-2xl border border-cenexa-border bg-white p-5 shadow-cenexa sm:p-7"><span className="grid h-11 w-11 place-items-center rounded-xl bg-cenexa-blue-soft text-cenexa-blue"><Icon aria-hidden="true" /></span><div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-cenexa-blue-dark">Cenexa systems</p><h3 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-cenexa-ink">{labels[0]}</h3><p className="mt-3 max-w-md text-sm leading-6 text-cenexa-muted">{labels[1]}</p><div className="mt-8 flex gap-2"><span className="h-2 w-24 rounded-full bg-cenexa-blue/25" /><span className="h-2 w-10 rounded-full bg-cenexa-blue" /></div></div></div>;
}
