"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Bot, Check, FileText, Workflow } from "lucide-react";
import { BrowserPreview, WhatsAppIcon } from "./shared";

const interfaces = [
  { key: "website", title: "Websites", slug: "website-development", copy: "Modern, high-performing websites that convert" },
  { key: "software", title: "Custom Software", slug: "custom-software", copy: "Custom software for your industry" },
  { key: "billing", title: "Billing Systems", slug: "billing-software", copy: "Smart billing & inventory for your business" },
  { key: "whatsapp", title: "WhatsApp Chatbots", slug: "whatsapp-chatbot", copy: "Engage, automate and grow on WhatsApp" },
  { key: "marketing", title: "Digital Marketing", slug: "digital-marketing", copy: "Content, Meta pages and growth campaigns" },
  { key: "automation", title: "AI Automation", slug: "ai-automation", copy: "Save time with intelligent automation" },
] as const;

export function HeroCharacterScene() {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      const scene = root.current!;
      const hero = scene.closest<HTMLElement>(".cx-hero");
      if (!hero) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-scene-card]", scene);
      const connections = gsap.utils.toArray<SVGPathElement>("[data-scene-connection]", scene);
      const network = gsap.utils.toArray<HTMLElement>("[data-scene-network]", scene);
      const character = scene.querySelector<HTMLElement>("[data-scene-character]");
      const globe = scene.querySelector<HTMLElement>("[data-scene-globe]");
      const orbit = scene.querySelector<HTMLElement>("[data-scene-orbit]");
      const card = (key: string) => scene.querySelector<HTMLElement>(`[data-scene-key="${key}"]`);
      const finalState = () => {
        gsap.set([character, globe, orbit], { clearProps: "all", opacity: 1 });
        gsap.set(cards, { clearProps: "all", autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "none" });
        gsap.set(connections, { clearProps: "all", opacity: .85, strokeDashoffset: 0 });
        gsap.set(network, { clearProps: "all", autoAlpha: 1, scale: 1, y: 0 });
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", finalState);
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const desktop = window.matchMedia("(min-width: 900px)").matches;
        const pin = desktop;
        gsap.set(character, { opacity: .92, scale: .98, y: 8, transformOrigin: "50% 72%" });
        gsap.set(globe, { opacity: .86, scale: .98, transformOrigin: "50% 50%" });
        gsap.set(orbit, { opacity: .72, rotate: -2, transformOrigin: "50% 50%" });
        // Keep the complete ecosystem readable on first paint; scrolling still
        // settles each card into its final position and activates the network.
        gsap.set(cards, { autoAlpha: .72, scale: .96, x: 0, y: 6, rotate: 0, filter: "blur(.2px)", transformOrigin: "50% 50%" });
        gsap.set(connections, { opacity: .25, strokeDashoffset: 18 });
        gsap.set(network, { autoAlpha: .78, scale: .96, y: 4, transformOrigin: "50% 50%" });
        const tl = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: {
            id: "cenexa-hero-ecosystem",
            trigger: hero,
            pin: pin ? hero : false,
            start: pin ? "top top" : "top 82%",
            end: pin ? () => `+=${desktop ? 1200 : 900}` : "bottom 58%",
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            pinSpacing: true,
          },
        });
        const first = card("website");
        const second = card("software");
        const billing = card("billing");
        const automation = card("automation");
        const whatsapp = card("whatsapp");
        const marketing = card("marketing");
        gsap.set(first, { x: desktop ? 82 : 26, y: -22, rotate: -2 });
        gsap.set(second, { x: desktop ? -84 : -26, y: -26, rotate: 2 });
        gsap.set(billing, { x: desktop ? -92 : -26, y: 8, rotate: 2 });
        gsap.set(automation, { x: desktop ? 94 : 26, y: 38, rotate: -2 });
        gsap.set(whatsapp, { x: desktop ? -78 : -26, y: 54, rotate: 1 });
        gsap.set(marketing, { x: desktop ? -106 : -26, y: 82, rotate: -2 });
        tl.addLabel("initial", 0)
          .addLabel("characterActivation", 0)
          .to(character, { opacity: 1, scale: 1, y: 0, duration: .8 }, "characterActivation")
          .to(globe, { opacity: 1, scale: 1, duration: .7 }, "characterActivation+=.08")
          .to(orbit, { opacity: 1, rotate: 2, duration: .8 }, "characterActivation")
          .addLabel("firstServices", .9)
          .to(first, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .75 }, "firstServices")
          .to(second, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .75 }, "firstServices+=.14")
          .addLabel("remainingServices", 2.05)
          .to(billing, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .7 }, "remainingServices")
          .to(automation, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .7 }, "remainingServices+=.12")
          .to(whatsapp, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .7 }, "remainingServices+=.24")
          .to(marketing, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: .7 }, "remainingServices+=.36")
          .addLabel("networkActivation", 3.35)
          .to(connections, { opacity: .85, strokeDashoffset: 0, duration: .9, stagger: .07 }, "networkActivation")
          .to(globe, { scale: 1.03, duration: .8 }, "networkActivation")
          .to(network, { autoAlpha: 1, scale: 1, y: 0, duration: .65, stagger: .06 }, "networkActivation+=.15")
          .addLabel("settle", 4.45)
          .to(character, { y: 0, duration: .5 }, "settle")
          .addLabel("release", 5.1);
        requestAnimationFrame(() => ScrollTrigger.refresh());
        if (document.fonts?.ready) void document.fonts.ready.then(() => ScrollTrigger.refresh());
        return () => tl.kill();
      });
      return () => mm.revert();
    }, root);
    return () => context.revert();
  }, []);
  return <div className="cx-hero-scene" ref={root} aria-label="Connected technology and marketing services">
    <div className="cx-scene-halo cx-scene-globe" data-scene-globe aria-hidden="true"><GlobeIllustration /></div>
    <div className="cx-scene-orbit" data-scene-orbit aria-hidden="true" />
    <svg className="cx-scene-connections" viewBox="0 0 720 520" aria-hidden="true">
      <path data-scene-connection d="M128 104 C224 84 278 116 344 166" />
      <path data-scene-connection d="M592 104 C514 92 470 126 408 168" />
      <path data-scene-connection d="M122 336 C214 324 278 296 344 270" />
      <path data-scene-connection d="M602 334 C520 322 464 296 414 270" />
      <path data-scene-connection d="M570 442 C514 402 472 372 430 338" />
      <path data-scene-connection d="M185 456 C245 404 290 370 328 340" />
    </svg>
    <Image className="cx-character" data-scene-character src="/images/cenexa-character.webp" alt="3D character in a blue jacket, blue headphones and orange sunglasses" width={813} height={900} priority sizes="(max-width: 767px) 250px, 290px" />
    <div className="cx-scene-network" aria-hidden="true">{["Singapore", "Malaysia", "Thailand", "Sri Lanka", "USA", "Canada", "Africa", "UAE", "Kuwait", "Qatar", "Australia"].map((market) => <span key={market} data-scene-network className="cx-scene-market">{market}</span>)}</div>
    {interfaces.map(item => <FloatingServiceInterface key={item.key} item={item} />)}
  </div>;
}

function GlobeIllustration() {
  return <svg className="cx-globe" viewBox="0 0 360 360" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="cx-globe-surface" cx=".32" cy=".23" r=".85"><stop stopColor="#eaf3ff" /><stop offset=".55" stopColor="#c8ddff" /><stop offset="1" stopColor="#a2c4ff" /></radialGradient>
      <radialGradient id="cx-globe-light" cx=".25" cy=".18" r=".9"><stop stopColor="white" stopOpacity=".65" /><stop offset=".7" stopColor="white" stopOpacity="0" /></radialGradient>
      <clipPath id="cx-globe-clip"><circle cx="180" cy="180" r="156" /></clipPath>
    </defs>
    <circle cx="180" cy="180" r="177" fill="#d6e6ff" fillOpacity=".22" />
    <circle cx="180" cy="180" r="156" fill="url(#cx-globe-surface)" />
    <g clipPath="url(#cx-globe-clip)">
      <g fill="#88b2f3" fillOpacity=".48" stroke="#afcdfb" strokeWidth="1.5" strokeLinejoin="round">
        <path d="m36 106 26-30 21-4 8 12 22-8 20 9 5 20-13 10-8 22-18 4-7 15-16-3-15-22-18-5-12-14Z" />
        <path d="m88 152 19 4 10 18 19 10 7 24-12 24-5 31-16 23-9-7 1-27-9-22-3-31-11-23Z" />
        <path d="m147 51 25-15 18 5 6 17-20 16-25-5Z" />
        <path d="m173 105 10-20 17-5 11 9 19-9 20 10 24 1 28 18 23 23-7 21-29-1-17 12-17-9-14 7-6 22-15 3-13-19-14-7-3-20-15-4-6-11-15 1-8-10Z" />
        <path d="m185 147 24-4 20 13 12 27-4 28-14 22-8 26-13 7-13-21-9-28-13-16 3-26Z" />
        <path d="m257 203 13 8 9 17-5 9-13-13-10-5Z" />
        <path d="m281 248 25-9 25 13 3 22-18 16-29-5-14-18Z" />
        <path d="m333 285 5 6-5 15-8 9-4-5Z" />
      </g>
      <g stroke="#f8fbff" strokeOpacity=".55" strokeWidth="1">
        <ellipse cx="180" cy="180" rx="105" ry="156" /><ellipse cx="180" cy="180" rx="48" ry="156" />
        <ellipse cx="180" cy="180" rx="156" ry="60" /><ellipse cx="180" cy="180" rx="156" ry="113" />
        <path d="M24 180h312M180 24v312" />
      </g>
      <circle cx="180" cy="180" r="156" fill="url(#cx-globe-light)" />
    </g>
    <ellipse cx="180" cy="180" rx="178" ry="91" transform="rotate(-22 180 180)" stroke="#7daeff" strokeOpacity=".4" strokeDasharray="6 11" />
    <circle cx="180" cy="180" r="156" stroke="white" strokeOpacity=".45" />
  </svg>;
}

function FloatingServiceInterface({ item }: { item: typeof interfaces[number] }) {
  return <Link data-scene-card data-scene-key={item.key} className={`cx-floating-interface cx-floating-interface--${item.key}`} href={`/services/${item.slug}`} aria-label={`Explore ${item.title}`}>
    <div className="cx-interface-title"><h2>{item.title}</h2><span aria-hidden="true">•••</span></div>
    {item.key === "whatsapp" ? <div className="cx-chat-preview" aria-hidden="true"><WhatsAppIcon /><div className="cx-chat-bubbles"><span>Hi! How can we help?</span><span>Connect me to a person</span></div><div className="cx-chat-actions"><i>Book a call</i><i>Pricing</i></div></div> : item.key === "billing" ? <div className="cx-billing-preview" aria-hidden="true">{["INV-2048", "INV-2047"].map((label, i) => <div key={label}><FileText /><span><b>{label}</b><i /><i /></span><Check /><small>{i ? "Paid" : "Due"}</small></div>)}</div> : item.key === "automation" ? <div className="cx-automation-preview" aria-hidden="true"><div><Bot /><b>TRIGGER</b></div><span /><div><Workflow /><b>AI RESULT</b></div><Check /></div> : <BrowserPreview type={item.key} />}
    <p>{item.copy}</p>
  </Link>;
}

