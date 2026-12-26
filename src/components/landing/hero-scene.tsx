"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Bot, Code2, FileText, Megaphone, MessageCircle, Monitor, Play } from "lucide-react";

const interfaces = [
  { key: "website", title: "Websites", slug: "website-development", copy: "Modern, high-performing websites that convert." },
  { key: "software", title: "Custom Software", slug: "custom-billing-software", copy: "Tailored systems for your business workflows." },
  { key: "billing", title: "Billing Software", slug: "custom-billing-software", copy: "GST invoicing, payments and inventory." },
  { key: "automation", title: "AI Automation", slug: "ai-automation-whatsapp-chatbots", copy: "Automate repetitive work and connect your tools." },
  { key: "whatsapp", title: "WhatsApp Chatbots", slug: "ai-automation-whatsapp-chatbots", copy: "Handle customer conversations around the clock." },
  { key: "marketing", title: "Digital Marketing", slug: "digital-marketing", copy: "Grow your brand and sales with Meta advertising." },
] as const;

const heroMarkets = [
  { name: "Malaysia", slot: "malaysia" },
  { name: "Singapore", slot: "singapore" },
  { name: "UAE", slot: "uae" },
  { name: "Thailand", slot: "thailand" },
  { name: "Sri Lanka", slot: "srilanka" },
  { name: "USA", slot: "usa" },
  { name: "Qatar", slot: "qatar" },
  { name: "Canada", slot: "canada" },
  { name: "Kuwait", slot: "kuwait" },
  { name: "South Africa", slot: "africa" },
  { name: "Australia", slot: "australia" },
] as const;

// Orbital emergence offsets (from central globe toward final position)
const CARD_MAP: Record<string, { startX: number; startY: number; rotate: number }> = {
  website:    { startX: 110,  startY: 95,   rotate: -3 },
  software:   { startX: -110, startY: 95,   rotate: 3 },
  billing:    { startX: 100,  startY: -95,  rotate: -3 },
  automation: { startX: 100,  startY: -45,  rotate: -2 },
  whatsapp:   { startX: -100, startY: 45,   rotate: 2 },
  marketing:  { startX: -100, startY: -55,  rotate: 3 },
};

export function HeroCharacterScene() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scene = root.current;
    if (!scene) return;

    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-scene-card]", scene);
      const connections = gsap.utils.toArray<SVGPathElement>("[data-scene-connection]", scene);
      const character = scene.querySelector<HTMLElement>("[data-scene-character]");
      const globe = scene.querySelector<HTMLElement>("[data-scene-globe]");
      const orbit = scene.querySelector<HTMLElement>(".cx-scene-orbit");
      const markets = gsap.utils.toArray<HTMLElement>("[data-scene-network]", scene);
      const wash = scene.querySelector<HTMLElement>(".cx-scene-wash");
      const particles = gsap.utils.toArray<HTMLElement>(".cx-particle", scene);

      const card = (key: string) => scene.querySelector<HTMLElement>(`[data-scene-key="${key}"]`);

      const finalState = () => {
        gsap.set([character, globe, orbit, wash], { clearProps: "all", opacity: 1 });
        gsap.set(cards, { clearProps: "all", autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "none" });
        gsap.set(connections, { clearProps: "all", opacity: 0.85, strokeDashoffset: 0 });
        gsap.set(markets, { clearProps: "all", autoAlpha: 1, scale: 1, y: 0 });
        gsap.set(particles, { clearProps: "all", opacity: 0.8 });
      };

      const mm = gsap.matchMedia();

      // ── 1. Reduced Motion Mode ──
      mm.add("(prefers-reduced-motion: reduce)", finalState);

      // ── 2. Mobile & Tablet (< 1024px) ──
      // Coordinated scrubbed ScrollTrigger timeline with natural document scrolling (no pinning traps)
      mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
        const hero = scene.closest<HTMLElement>(".cx-hero") || scene;
        const mobileOffsets: Record<string, { x: number; y: number; rotate: number }> = {
          website:    { x: 18,  y: -36, rotate: -2 },
          software:   { x: -18, y: -36, rotate: 2 },
          billing:    { x: 16,  y: -44, rotate: -2 },
          automation: { x: -16, y: -44, rotate: 2 },
          whatsapp:   { x: 14,  y: -52, rotate: -1.5 },
          marketing:  { x: -14, y: -52, rotate: 1.5 },
        };

        // Stage 1 — Initial composition: character & globe centered, cards poised compactly near globe
        gsap.set(character, { opacity: 1, scale: 0.95, y: 10, transformOrigin: "50% 75%" });
        gsap.set(globe, { opacity: 0.92, scale: 0.93, transformOrigin: "50% 50%" });
        gsap.set(orbit, { opacity: 0.72, rotate: -10, transformOrigin: "50% 50%" });
        gsap.set(connections, { opacity: 0, strokeDashoffset: 40 });
        gsap.set(markets, { autoAlpha: 0.25, scale: 0.88, transformOrigin: "50% 50%" });

        cards.forEach((el) => {
          const key = el.getAttribute("data-scene-key") || "";
          const offset = mobileOffsets[key] || { x: 0, y: -32, rotate: 0 };
          gsap.set(el, {
            autoAlpha: 0.14,
            scale: 0.84,
            x: offset.x,
            y: offset.y,
            rotate: offset.rotate,
            transformOrigin: "50% 50%",
          });
        });

        const mobileTl = gsap.timeline({
          scrollTrigger: {
            id: "cenexa-hero-mobile",
            trigger: hero,
            start: "top top+=56",
            end: "bottom 55%",
            scrub: 0.55,
            invalidateOnRefresh: true,
          },
        });

        // Stage 2 (0 -> 0.35): Character & globe subtly animate; Website & Custom Software emerge
        mobileTl
          .addLabel("begin", 0)
          .to(globe, { scale: 1.03, opacity: 1, ease: "power1.out", duration: 0.45 }, "begin")
          .to(character, { scale: 1.02, y: -4, ease: "power1.out", duration: 0.45 }, "begin")
          .to(orbit, { rotate: 6, opacity: 1, ease: "none", duration: 1.1 }, "begin")
          .to(
            card("website"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.4, ease: "power2.out" },
            "begin+=0.06"
          )
          .to(
            card("software"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.4, ease: "power2.out" },
            "begin+=0.14"
          )
          // Stage 3 (0.35 -> 0.78): Billing, AI Automation, WhatsApp & Marketing animate into grid
          .addLabel("mid", 0.35)
          .to(
            card("billing"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.38, ease: "power2.out" },
            "mid"
          )
          .to(
            card("automation"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.38, ease: "power2.out" },
            "mid+=0.08"
          )
          .to(
            card("whatsapp"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.38, ease: "power2.out" },
            "mid+=0.16"
          )
          .to(
            card("marketing"),
            { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.38, ease: "power2.out" },
            "mid+=0.24"
          )
          // Stage 4 (0.78 -> 1.0): Settle naturally, draw connections & reveal market tags
          .addLabel("settle", 0.76)
          .to(character, { y: 0, scale: 1, duration: 0.28, ease: "power1.out" }, "settle")
          .to(globe, { scale: 1, duration: 0.28, ease: "power1.out" }, "settle")
          .to(orbit, { rotate: 14, duration: 0.28, ease: "none" }, "settle")
          .to(connections, { opacity: 0.85, strokeDashoffset: 0, duration: 0.26, stagger: 0.04, ease: "power1.out" }, "settle")
          .to(markets, { autoAlpha: 1, scale: 1, duration: 0.24, stagger: 0.02, ease: "power2.out" }, "settle+=0.04");

        const onRefresh = () => ScrollTrigger.refresh();
        window.addEventListener("orientationchange", onRefresh, { passive: true });

        return () => {
          window.removeEventListener("orientationchange", onRefresh);
          mobileTl.kill();
        };
      });

      // ── 3. Desktop (>= 1024px) ──
      // Signature GSAP scroll-driven emergence from globe with controlled pinning
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const hero = scene.closest<HTMLElement>(".cx-hero") || scene;

        // Initial State (Matches Image 1: central 3D boy and globe composition only)
        gsap.set(character, { opacity: 1, scale: 0.98, y: 6, transformOrigin: "50% 75%" });
        gsap.set(globe, { opacity: 0.92, scale: 0.96, transformOrigin: "50% 50%" });
        gsap.set(orbit, { opacity: 0.75, rotate: -6, transformOrigin: "50% 50%" });
        gsap.set(connections, { opacity: 0, strokeDashoffset: 40 });
        gsap.set(markets, { autoAlpha: 0.2, scale: 0.88, transformOrigin: "50% 50%" });

        // Tucked starting position near center of globe for each card
        cards.forEach((el) => {
          const key = el.getAttribute("data-scene-key") || "";
          const start = CARD_MAP[key] || { startX: 0, startY: 0, rotate: 0 };
          gsap.set(el, {
            autoAlpha: 0,
            scale: 0.48,
            x: start.startX,
            y: start.startY,
            rotate: start.rotate,
            filter: "blur(3.5px)",
            transformOrigin: "50% 50%",
          });
        });

        // Coordinated GSAP ScrollTrigger timeline with scrub
        const tl = gsap.timeline({
          scrollTrigger: {
            id: "cenexa-hero-ecosystem",
            trigger: hero,
            pin: true,
            start: "top top",
            end: "+=650",
            scrub: 1.2,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            pinSpacing: true,
          },
        });

        // Phase 1 (0 -> 0.35): Central globe & character breathe, upper cards emerge
        tl.addLabel("start", 0)
          .to(globe, { scale: 1.02, opacity: 1, ease: "power1.out", duration: 1.2 }, "start")
          .to(character, { scale: 1, y: 0, ease: "power1.out", duration: 1.2 }, "start")
          .to(orbit, { rotate: 12, opacity: 1, ease: "none", duration: 2.5 }, "start")
          .to(
            card("website"),
            {
              autoAlpha: 1,
              x: 0,
              y: 0,
              scale: 1,
              rotate: 0,
              filter: "blur(0px)",
              duration: 1.0,
              ease: "power2.out",
            },
            "start+=0.1"
          )
          .to(
            card("software"),
            {
              autoAlpha: 1,
              x: 0,
              y: 0,
              scale: 1,
              rotate: 0,
              filter: "blur(0px)",
              duration: 1.0,
              ease: "power2.out",
            },
            "start+=0.2"
          )
          // Phase 2 (0.35 -> 0.75): Lower cards rise into orbital positions
          .addLabel("mid", 0.7)
          .to(card("billing"), { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: 1, ease: "power2.out" }, "mid+=0.05")
          .to(card("whatsapp"), { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", duration: 1, ease: "power2.out" }, "mid+=0.1")
          .to(
            card("automation"),
            {
              autoAlpha: 1,
              x: 0,
              y: 0,
              scale: 1,
              rotate: 0,
              filter: "blur(0px)",
              duration: 1.0,
              ease: "power2.out",
            },
            "mid"
          )
          .to(
            card("marketing"),
            {
              autoAlpha: 1,
              x: 0,
              y: 0,
              scale: 1,
              rotate: 0,
              filter: "blur(0px)",
              duration: 1.0,
              ease: "power2.out",
            },
            "mid+=0.15"
          )
          // Phase 3 (0.75 -> 1.0): Network activation & crisp orbital settling (Matches Image 2)
          .addLabel("complete", 1.4)
          .to(
            connections,
            {
              opacity: 0.85,
              strokeDashoffset: 0,
              duration: 0.8,
              stagger: 0.08,
              ease: "power1.out",
            },
            "complete"
          )
          .to(
            markets,
            {
              autoAlpha: 1,
              scale: 1,
              duration: 0.6,
              stagger: 0.04,
              ease: "back.out(1.4)",
            },
            "complete+=0.1"
          )
          .to(character, { y: -2, duration: 0.4, ease: "power1.inOut" }, "complete+=0.2");

        return () => {
          tl.kill();
        };
      });

      return () => mm.revert();
    }, root);

    return () => context.revert();
  }, []);

  return (
    <div className="cx-hero-scene" ref={root} aria-label="Connected technology and marketing services">
      {/* Decorative 3-D particles */}
      <DecorativeParticles />

      <div className="cx-scene-stage">
        <div className="cx-scene-wash" aria-hidden="true" />
        <div className="cx-scene-halo cx-scene-globe" data-scene-globe aria-hidden="true">
          <GlobeIllustration />
        </div>
        <div className="cx-scene-orbit" aria-hidden="true" />
        <svg className="cx-scene-connections" viewBox="0 0 680 560" aria-hidden="true">
          <path data-scene-connection d="M180 140 C240 160, 275 185, 315 215" />
          <path data-scene-connection d="M340 135 L340 180" />
          <path data-scene-connection d="M510 155 C455 170, 420 190, 385 215" />
          <path data-scene-connection d="M175 340 C235 330, 275 315, 310 295" />
          <path data-scene-connection d="M515 330 C455 320, 415 305, 385 290" />
          <path data-scene-connection d="M495 450 C445 415, 410 385, 375 345" />
        </svg>

        <div className="cx-scene-character-wrap" data-scene-character>
          <Image
            className="cx-character"
            src="/images/cenexa-character.webp"
            alt="3D character in a blue jacket, blue headphones and orange sunglasses"
            width={813}
            height={900}
            priority
            sizes="(max-width: 767px) 220px, (max-width: 1023px) 260px, 280px"
          />
        </div>

        <div className="cx-scene-network" aria-hidden="true">
          {heroMarkets.map((market) => (
            <span key={market.name} data-scene-network className={`cx-scene-market cx-scene-market--${market.slot}`}>
              {market.name}
            </span>
          ))}
        </div>

        <div className="cx-scene-cards">
          {interfaces.map((item) => (
            <FloatingServiceInterface key={item.key} item={item} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Decorative particles ─── */
const PARTICLES = [
  { cls: "cx-particle--orb-lg",  style: { top: "12%",  left: "18%"  } },
  { cls: "cx-particle--orb-sm",  style: { top: "28%",  left: "8%"   } },
  { cls: "cx-particle--orb-sm",  style: { top: "14%",  right: "22%" } },
  { cls: "cx-particle--cube",    style: { top: "60%",  left: "12%"  } },
  { cls: "cx-particle--ring",    style: { bottom: "18%", right: "10%" } },
  { cls: "cx-particle--dot-grp", style: { bottom: "30%", left: "6%"  } },
];

function DecorativeParticles() {
  return (
    <div className="cx-particles" aria-hidden="true">
      {PARTICLES.map((p, i) => (
        <span key={i} className={`cx-particle ${p.cls}`} style={p.style as React.CSSProperties} />
      ))}
    </div>
  );
}

function GlobeIllustration() {
  return (
    <svg className="cx-globe" viewBox="0 0 360 360" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="cx-globe-surface" cx=".32" cy=".23" r=".85">
          <stop stopColor="#edf4ff" />
          <stop offset=".55" stopColor="#cee1ff" />
          <stop offset="1" stopColor="#a9c9ff" />
        </radialGradient>
        <radialGradient id="cx-globe-light" cx=".25" cy=".18" r=".9">
          <stop stopColor="white" stopOpacity=".7" />
          <stop offset=".7" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <clipPath id="cx-globe-clip">
          <circle cx="180" cy="180" r="156" />
        </clipPath>
      </defs>
      <circle cx="180" cy="180" r="176" fill="#d8e8ff" fillOpacity=".24" />
      <circle cx="180" cy="180" r="156" fill="url(#cx-globe-surface)" />
      <g clipPath="url(#cx-globe-clip)">
        <g fill="#8ab4f5" fillOpacity=".46" stroke="#b5d1fb" strokeWidth="1.4" strokeLinejoin="round">
          <path d="m36 106 26-30 21-4 8 12 22-8 20 9 5 20-13 10-8 22-18 4-7 15-16-3-15-22-18-5-12-14Z" />
          <path d="m88 152 19 4 10 18 19 10 7 24-12 24-5 31-16 23-9-7 1-27-9-22-3-31-11-23Z" />
          <path d="m147 51 25-15 18 5 6 17-20 16-25-5Z" />
          <path d="m173 105 10-20 17-5 11 9 19-9 20 10 24 1 28 18 23 23-7 21-29-1-17 12-17-9-14 7-6 22-15 3-13-19-14-7-3-20-15-4-6-11-15 1-8-10Z" />
          <path d="m185 147 24-4 20 13 12 27-4 28-14 22-8 26-13 7-13-21-9-28-13-16 3-26Z" />
          <path d="m257 203 13 8 9 17-5 9-13-13-10-5Z" />
          <path d="m281 248 25-9 25 13 3 22-18 16-29-5-14-18Z" />
          <path d="m333 285 5 6-5 15-8 9-4-5Z" />
        </g>
        <g stroke="#f8fbff" strokeOpacity=".58" strokeWidth="1">
          <ellipse cx="180" cy="180" rx="105" ry="156" />
          <ellipse cx="180" cy="180" rx="48" ry="156" />
          <ellipse cx="180" cy="180" rx="156" ry="60" />
          <ellipse cx="180" cy="180" rx="156" ry="113" />
          <path d="M24 180h312M180 24v312" />
        </g>
        <circle cx="180" cy="180" r="156" fill="url(#cx-globe-light)" />
      </g>
      <ellipse cx="180" cy="180" rx="178" ry="91" transform="rotate(-22 180 180)" stroke="#7daeff" strokeOpacity=".38" strokeDasharray="6 11" />
      <circle cx="180" cy="180" r="156" stroke="white" strokeOpacity=".5" />
    </svg>
  );
}

function CardIcon({ kind }: { kind: typeof interfaces[number]["key"] }) {
  if (kind === "website") return <Monitor size={13} />;
  if (kind === "software") return <Code2 size={13} />;
  if (kind === "billing") return <FileText size={13} />;
  if (kind === "automation") return <Bot size={13} />;
  if (kind === "whatsapp") return <MessageCircle size={13} />;
  return <Megaphone size={13} />;
}

function FloatingServiceInterface({ item }: { item: typeof interfaces[number] }) {
  return (
    <Link
      data-scene-card
      data-scene-key={item.key}
      className={`cx-floating-interface cx-floating-interface--${item.key}`}
      href={`/services/${item.slug}`}
      aria-label={`Explore ${item.title}`}
    >
      <div className="cx-interface-title">
        <span className={`cx-interface-badge cx-interface-badge--${item.key}`} aria-hidden="true">
          <CardIcon kind={item.key} />
        </span>
        <h2>{item.title}</h2>
        <span className="cx-interface-dots" aria-hidden="true">•••</span>
      </div>

      {item.key === "website" && (
        <div className="cx-mini-preview cx-mini-preview--website" aria-hidden="true">
          <div className="cx-mini-chrome"><i /><i /><i /></div>
          <div className="cx-mini-web-body">
            <div>
              <strong>Built for what&apos;s next.</strong>
              <span />
            </div>
            <div className="cx-mini-web-chart"><i /><i /><i /></div>
          </div>
        </div>
      )}

      {item.key === "software" && (
        <div className="cx-mini-preview cx-mini-preview--software" aria-hidden="true">
          <aside><i /><i /><i /><i /></aside>
          <div className="cx-mini-soft-main">
            <div className="cx-mini-soft-kpis"><i /><i /><i /></div>
            <div className="cx-mini-soft-bars">
              {[36, 62, 48, 80, 56, 92, 68, 86].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        </div>
      )}

      {item.key === "automation" && (
        <div className="cx-mini-preview cx-mini-preview--automation" aria-hidden="true">
          <div className="cx-mini-auto-node"><Bot size={13} /></div>
          <span className="cx-mini-auto-arrow">→</span>
          <div className="cx-mini-auto-node cx-mini-auto-node--accent"><Play size={12} /></div>
        </div>
      )}

      {item.key === "billing" && (
        <div className="cx-mini-preview cx-mini-preview--billing" aria-hidden="true">
          <div className="cx-mini-inv-row"><FileText size={12} /><span>Invoice</span><b>Paid</b></div>
          <div className="cx-mini-inv-row"><FileText size={12} /><span>Receipt</span><b>Ready</b></div>
        </div>
      )}

      {item.key === "whatsapp" && (
        <div className="cx-mini-preview cx-mini-preview--whatsapp" aria-hidden="true">
          <div className="cx-mini-wa-bubble">How can we help?</div>
        </div>
      )}

      {item.key === "marketing" && (
        <div className="cx-mini-preview cx-mini-preview--marketing" aria-hidden="true">
          <div className="cx-mini-mkt-left">
            <div className="cx-mini-mkt-icons">
              <b className="is-meta">∞</b>
              <b className="is-ig">◎</b>
              <b className="is-yt">▶</b>
            </div>
            <div className="cx-mini-mkt-bars">
              {[34, 52, 44, 70, 88].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="cx-mini-mkt-pill">
            <span>CONNECT</span>
            <span>ENGAGE</span>
            <span>GROW</span>
          </div>
        </div>
      )}

      <p>{item.copy}</p>
    </Link>
  );
}
