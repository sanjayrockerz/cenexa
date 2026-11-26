"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Bot, Check, Code2, FileText, Megaphone, Monitor, Play, ReceiptText } from "lucide-react";
import { WhatsAppIcon } from "./shared";

const interfaces = [
  { key: "website", title: "Websites", slug: "website-development", copy: "Modern, high-performing websites that convert." },
  { key: "software", title: "Custom Software", slug: "custom-software", copy: "Tailored software for your business needs." },
  { key: "billing", title: "Billing Systems", slug: "billing-software", copy: "Smart billing & inventory for your business." },
  { key: "automation", title: "AI Automation", slug: "ai-automation", copy: "Save time with intelligent automation." },
  { key: "whatsapp", title: "WhatsApp Chatbots", slug: "whatsapp-chatbot", copy: "Automate support, sales and more on WhatsApp." },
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
  { name: "Africa", slot: "africa" },
  { name: "Australia", slot: "australia" },
] as const;

// Parallax depth config per card — positive y = moves down slower (feels further back)
const CARD_PARALLAX: Record<string, { y: number; rotation: number; x?: number }> = {
  website:    { y: -55,  rotation: -1.5 },
  software:   { y: -40,  rotation:  1.2, x: 6 },
  billing:    { y: -65,  rotation: -1.8 },
  automation: { y: -50,  rotation:  1.4 },
  whatsapp:   { y: -48,  rotation: -1.1 },
  marketing:  { y: -38,  rotation:  1.6, x: -5 },
};

export function HeroCharacterScene() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scene = root.current;
    if (!scene) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      const cards   = gsap.utils.toArray<HTMLElement>("[data-scene-card]", scene);
      const character = scene.querySelector<HTMLElement>("[data-scene-character]");
      const globe   = scene.querySelector<HTMLElement>("[data-scene-globe]");
      const orbit   = scene.querySelector<HTMLElement>(".cx-scene-orbit");
      const markets = gsap.utils.toArray<HTMLElement>("[data-scene-network]", scene);
      const wash    = scene.querySelector<HTMLElement>(".cx-scene-wash");
      const particles = gsap.utils.toArray<HTMLElement>(".cx-particle", scene);

      /* ─── 1. Entry animations (play once on mount, then clear) ─── */
      if (!reduced) {
        gsap.from([globe, orbit, wash], {
          opacity: 0,
          scale: 0.94,
          duration: 0.75,
          stagger: 0.06,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });

        gsap.from(character, {
          opacity: 0,
          y: 18,
          duration: 0.65,
          delay: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from(cards, {
          opacity: 0,
          y: 14,
          scale: 0.96,
          duration: 0.55,
          stagger: 0.055,
          delay: 0.18,
          ease: "power2.out",
          clearProps: "transform,opacity,scale",
        });

        gsap.from(markets, {
          opacity: 0,
          scale: 0.88,
          duration: 0.4,
          stagger: 0.03,
          delay: 0.32,
          ease: "back.out(1.6)",
          clearProps: "transform,opacity",
        });

        gsap.from(particles, {
          opacity: 0,
          scale: 0.5,
          duration: 0.6,
          stagger: 0.07,
          delay: 0.5,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      }

      /* ─── 2. Idle floating micro-animations (always running, reversed by reduced) ─── */
      if (!reduced) {
        // Globe: gentle slow bob
        gsap.to(globe, {
          y: -10,
          duration: 4.2,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });

        // Orbit ring: very slow rotation
        gsap.to(orbit, {
          rotation: 360,
          duration: 28,
          ease: "none",
          repeat: -1,
          transformOrigin: "50% 50%",
        });

        // Character: gentle up-down float + tiny tilt
        gsap.to(character, {
          y: -8,
          rotation: 0.6,
          duration: 3.6,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });

        // Cards: staggered independent float at different rhythms
        cards.forEach((card, i) => {
          const dir = i % 2 === 0 ? -1 : 1;
          const dur = 3.2 + i * 0.35;
          gsap.to(card, {
            y: dir * 7,
            rotation: dir * 0.4,
            duration: dur,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: i * 0.22,
          });
        });

        // Market labels: gentle horizontal drift
        markets.forEach((m, i) => {
          gsap.to(m, {
            x: (i % 2 === 0 ? 1 : -1) * 4,
            duration: 2.8 + i * 0.2,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: i * 0.15,
          });
        });

        // Particles: each with a unique floating path
        particles.forEach((p, i) => {
          gsap.to(p, {
            y: (i % 2 === 0 ? -16 : -20),
            x: (i % 3 === 0 ? 8 : -6),
            rotation: i % 2 === 0 ? 15 : -12,
            duration: 3.5 + i * 0.4,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: i * 0.3,
          });
        });
      }

      /* ─── 3. Scroll-driven parallax (scrub on the hero section) ─── */
      if (!reduced) {
        const heroSection = scene.closest(".cx-hero--cinematic") as HTMLElement | null;
        const trigger = heroSection ?? scene;

        const st = {
          trigger,
          start: "top top",
          end: "bottom top",
          scrub: 1.4,
          invalidateOnRefresh: true,
        };

        // Globe drifts up slowly (feels far in background)
        gsap.to(globe, {
          y: "-=56",
          scale: 0.92,
          opacity: 0.6,
          ease: "none",
          scrollTrigger: st,
        });

        // Character moves up faster (mid-ground)
        gsap.to(character, {
          y: "-=90",
          scale: 0.96,
          ease: "none",
          scrollTrigger: st,
        });

        // Orbit ring: drift + subtle shrink
        gsap.to(orbit, {
          y: "-=44",
          scale: 0.9,
          opacity: 0.4,
          ease: "none",
          scrollTrigger: st,
        });

        // Cards: each parallax at their configured rate
        cards.forEach((card) => {
          const key = (card as HTMLElement).dataset.sceneKey as keyof typeof CARD_PARALLAX;
          const cfg = CARD_PARALLAX[key] ?? { y: -48, rotation: 0 };
          gsap.to(card, {
            y: `+=${cfg.y}`,
            x: cfg.x ? `+=${cfg.x}` : undefined,
            rotation: `+=${cfg.rotation}`,
            opacity: 0.1,
            ease: "none",
            scrollTrigger: st,
          });
        });

        // Market labels: fast exit (foreground layer)
        gsap.to(markets, {
          y: "-=28",
          opacity: 0,
          ease: "none",
          stagger: { each: 0.03, from: "random" },
          scrollTrigger: st,
        });

        // Particles: very fast upward drift (closest layer)
        gsap.to(particles, {
          y: "-=120",
          opacity: 0,
          ease: "none",
          stagger: 0.04,
          scrollTrigger: st,
        });

        // Wash glow: fade and drift
        gsap.to(wash, {
          y: "-=30",
          opacity: 0.3,
          ease: "none",
          scrollTrigger: st,
        });
      }

    }, root);

    return () => context.revert();
  }, []);

  return (
    <div className="cx-hero-scene" ref={root} aria-label="Connected technology and marketing services">
      {/* Decorative 3-D particles — purely presentational */}
      <DecorativeParticles />

      <div className="cx-scene-stage">
        <div className="cx-scene-wash" aria-hidden="true" />
        <div className="cx-scene-halo cx-scene-globe" data-scene-globe aria-hidden="true">
          <GlobeIllustration />
        </div>
        <div className="cx-scene-orbit" aria-hidden="true" />
        <svg className="cx-scene-connections" viewBox="0 0 680 560" aria-hidden="true">
          <path d="M180 140 C240 160, 275 185, 315 215" />
          <path d="M340 135 L340 180" />
          <path d="M510 155 C455 170, 420 190, 385 215" />
          <path d="M175 340 C235 330, 275 315, 310 295" />
          <path d="M515 330 C455 320, 415 305, 385 290" />
          <path d="M495 450 C445 415, 410 385, 375 345" />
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
  if (kind === "billing") return <ReceiptText size={13} />;
  if (kind === "automation") return <Bot size={13} />;
  if (kind === "whatsapp") return <WhatsAppIcon />;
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

      {item.key === "billing" && (
        <div className="cx-mini-preview cx-mini-preview--billing" aria-hidden="true">
          {["INV-2048", "INV-2047"].map((inv) => (
            <div key={inv} className="cx-mini-inv-row">
              <FileText size={11} />
              <span>{inv}</span>
              <b><Check size={9} /> Paid</b>
            </div>
          ))}
        </div>
      )}

      {item.key === "automation" && (
        <div className="cx-mini-preview cx-mini-preview--automation" aria-hidden="true">
          <div className="cx-mini-auto-node"><Bot size={13} /></div>
          <span className="cx-mini-auto-arrow">→</span>
          <div className="cx-mini-auto-node cx-mini-auto-node--accent"><Play size={12} /></div>
        </div>
      )}

      {item.key === "whatsapp" && (
        <div className="cx-mini-preview cx-mini-preview--whatsapp" aria-hidden="true">
          <div className="cx-mini-wa-bubble">Hi! How can we help?</div>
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
