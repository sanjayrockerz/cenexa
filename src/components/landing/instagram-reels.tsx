"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Film, Play, ShieldCheck } from "lucide-react";
import type { InstagramReelEntity, ReelPlacement } from "@/types/admin";

function hasThirdPartyMediaConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem("cenexa_cookie_consent");
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { decided?: boolean; marketing?: boolean };
    return Boolean(parsed?.decided && parsed?.marketing);
  } catch {
    return false;
  }
}

export function InstagramReelsSection({ placement = "HOMEPAGE" }: { placement?: ReelPlacement }) {
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [mediaConsent, setMediaConsent] = useState<boolean>(false);
  const [manuallyLoadedIds, setManuallyLoadedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;

    // 1. Sync consent state from localStorage & listen for updates
    setMediaConsent(hasThirdPartyMediaConsent());
    const onConsentUpdate = () => {
      setMediaConsent(hasThirdPartyMediaConsent());
    };
    window.addEventListener("cenexa-cookie-consent-updated", onConsentUpdate);

    // 2. Fetch live saved reels & section visibility from server for this placement
    fetch(`/api/public-reels?placement=${placement}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sectionVisible?: boolean; reels?: InstagramReelEntity[] } | null) => {
        if (!active || !data) return;
        setSectionVisible(data.sectionVisible !== false);
        if (Array.isArray(data.reels)) {
          setReels(data.reels);
        }
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
      window.removeEventListener("cenexa-cookie-consent-updated", onConsentUpdate);
    };
  }, [placement]);

  if (loaded && (!sectionVisible || reels.length === 0)) {
    return null;
  }

  const handleLoadReel = (id: string) => {
    setManuallyLoadedIds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section
      id="creative-showcase"
      className="cx-reels-section py-16 md:py-20 bg-white border-t border-slate-100 overflow-x-clip"
      aria-labelledby="reels-heading"
    >
      <div className="cx-container">
        {/* Section Header */}
        <div className="max-w-2xl">
          <span className="cx-section-pill">CREATIVE SHOWCASE</span>
          <h2
            id="reels-heading"
            className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0d2240] tracking-tight mt-3"
          >
            Creativity in motion.
          </h2>
          <p className="text-slate-600 text-base md:text-lg mt-3.5 leading-relaxed">
            Explore our creative content, campaigns and digital storytelling.
          </p>
        </div>

        {/* Reels Grid (Desktop 3-col, Tablet 2-col, Mobile horizontal snap carousel) */}
        <div className="mt-9 flex overflow-x-auto snap-x snap-mandatory gap-5 pb-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0">
          {reels.map((reel, index) => {
            const canLoadEmbed = mediaConsent || Boolean(manuallyLoadedIds[reel.id]);
            const embedSrc = `https://www.instagram.com/reel/${reel.shortcode}/embed/`;

            return (
              <article
                key={reel.id}
                className="cx-reel-card w-[78vw] max-w-[320px] shrink-0 snap-center md:w-auto md:max-w-none flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:border-[#175cff]/40 transition-colors min-w-0"
              >
                {/* Strict 9:16 vertical player container */}
                <div className="relative aspect-[9/16] w-full bg-slate-950 overflow-hidden">
                  {canLoadEmbed ? (
                    <iframe
                      src={embedSrc}
                      title={reel.title || `Cenexa Systems Instagram Reel ${index + 1}`}
                      loading="lazy"
                      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full border-0 bg-white"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-between p-6 text-center bg-gradient-to-b from-[#0b1f40] via-[#0f2954] to-[#071529] text-white">
                      <div className="w-full flex items-center justify-between text-[11px] font-semibold text-blue-200/90">
                        <span className="inline-flex items-center gap-1.5">
                          <Film size={13} /> Instagram Reel
                        </span>
                        <span className="font-mono text-[10px] opacity-80">9:16</span>
                      </div>

                      <div className="space-y-4 my-auto px-2">
                        <button
                          type="button"
                          onClick={() => handleLoadReel(reel.id)}
                          aria-label={`Load and play ${reel.title || `Instagram Reel ${index + 1}`}`}
                          className="mx-auto w-16 h-16 rounded-full bg-[#175cff] hover:bg-[#073fd4] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                        >
                          <Play size={24} fill="currentColor" className="ml-0.5" />
                        </button>

                        <div>
                          <h3 className="text-base font-bold text-white leading-snug">
                            {reel.title || `Cenexa Reel #${index + 1}`}
                          </h3>
                          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                            Click to load the official Instagram player. Third-party media cookies apply when loaded.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLoadReel(reel.id)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0d2240] hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
                        >
                          Load Instagram Reel
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
                        <span>Privacy-first lazy embed</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card footer with optional title + View on Instagram fallback */}
                <div className="px-4 py-3 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#0d2240] truncate">
                    {reel.title || `Cenexa Creative Reel #${index + 1}`}
                  </span>
                  <a
                    href={reel.reelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#175cff] hover:text-[#073fd4] shrink-0 transition-colors"
                  >
                    <span>View on Instagram</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
