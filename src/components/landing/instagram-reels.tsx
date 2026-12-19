"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ExternalLink, Film, Loader2, Play, ShieldCheck } from "lucide-react";
import type { InstagramReelEntity, ReelPlacement } from "@/types/admin";

type CardMediaState = "preview" | "loading_embed" | "embed_ready" | "playing_video" | "unavailable";

export function InstagramReelsSection({ placement = "HOMEPAGE" }: { placement?: ReelPlacement }) {
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [cardStates, setCardStates] = useState<Record<string, CardMediaState>>({});

  useEffect(() => {
    let active = true;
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
    };
  }, [placement]);

  if (loaded && (!sectionVisible || reels.length === 0)) {
    return null;
  }

  const setStateFor = (id: string, next: CardMediaState) => {
    setCardStates((prev) => ({ ...prev, [id]: next }));
  };

  const handlePlay = (reel: InstagramReelEntity) => {
    if (reel.videoUrl) {
      setStateFor(reel.id, "playing_video");
      return;
    }
    setStateFor(reel.id, "loading_embed");
  };

  return (
    <section
      id="creative-showcase"
      className="cx-reels-section py-12 md:py-16 bg-white border-t border-slate-100 overflow-x-clip"
      aria-labelledby="reels-heading"
    >
      <div className="cx-container">
        {/* Section Header */}
        <div className="max-w-2xl">
          <span className="cx-section-pill">CREATIVE SHOWCASE</span>
          <h2
            id="reels-heading"
            className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold text-[#0d2240] tracking-tight mt-2.5"
          >
            Creativity in motion.
          </h2>
          <p className="text-slate-600 text-sm md:text-base mt-2.5 leading-relaxed">
            Explore our creative content, campaigns and digital storytelling.
          </p>
        </div>

        {/* Reels Showcase: Compact 3-col desktop (~285px cards), 2-col tablet, horizontal snap carousel on mobile */}
        <div className="mt-8 flex overflow-x-auto snap-x snap-mandatory gap-4 pb-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:max-w-[620px] lg:max-w-[920px] md:mx-auto md:gap-6 md:overflow-visible md:pb-0">
          {reels.map((reel, index) => {
            const state: CardMediaState = cardStates[reel.id] || "preview";
            const embedSrc = `https://www.instagram.com/reel/${reel.shortcode}/embed/`;
            const label = reel.title || `Cenexa Systems Reel ${index + 1}`;

            return (
              <article
                key={reel.id}
                className="cx-reel-card w-[72vw] max-w-[285px] shrink-0 snap-center md:w-full md:max-w-[292px] md:mx-auto flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:border-[#175cff]/40 transition-colors min-w-0"
              >
                {/* Compact 9:16 portrait media stage */}
                <div className="relative aspect-[9/16] w-full bg-[#0b1f40] overflow-hidden">
                  {state === "playing_video" && reel.videoUrl ? (
                    <video
                      src={reel.videoUrl}
                      poster={reel.thumbnailUrl}
                      controls
                      autoPlay
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover bg-black"
                      onError={() => setStateFor(reel.id, "unavailable")}
                    />
                  ) : state === "loading_embed" || state === "embed_ready" ? (
                    <>
                      <iframe
                        src={embedSrc}
                        title={label}
                        loading="lazy"
                        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        allowFullScreen
                        onLoad={() => setStateFor(reel.id, "embed_ready")}
                        onError={() => setStateFor(reel.id, "unavailable")}
                        className="absolute inset-0 w-full h-full border-0 bg-white"
                      />
                      {state === "loading_embed" && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0b1f40]/90 text-white p-4 text-center">
                          <Loader2 size={24} className="animate-spin text-blue-300" />
                          <span className="text-xs font-semibold">Loading Instagram Reel…</span>
                        </div>
                      )}
                      {state === "embed_ready" && (
                        <button
                          type="button"
                          onClick={() => setStateFor(reel.id, "unavailable")}
                          className="absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-slate-900"
                        >
                          Blank player? Show fallback
                        </button>
                      )}
                    </>
                  ) : (
                    /* Preview available OR Unavailable fallback */
                    <div className="absolute inset-0 flex flex-col justify-between p-4 text-white bg-gradient-to-b from-[#0b1f40] via-[#102b56] to-[#081730]">
                      {reel.thumbnailUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={reel.thumbnailUrl}
                          alt={label}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081730]/90 via-[#081730]/35 to-[#081730]/70" />

                      <div className="relative z-10 flex items-center justify-between text-[11px] font-semibold text-blue-100">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 backdrop-blur-xs">
                          <Film size={12} /> Instagram Reel
                        </span>
                        <span className="font-mono text-[10px] opacity-80">9:16</span>
                      </div>

                      <div className="relative z-10 my-auto flex flex-col items-center text-center px-2 space-y-3">
                        {state === "unavailable" ? (
                          <>
                            <div className="w-11 h-11 rounded-full bg-amber-500/20 border border-amber-300/40 flex items-center justify-center text-amber-200">
                              <AlertCircle size={20} />
                            </div>
                            <p className="text-xs font-semibold text-white">
                              Instagram embed unavailable in this browser
                            </p>
                            <a
                              href={reel.reelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#0d2240] text-xs font-bold hover:bg-blue-50 transition-colors"
                            >
                              View on Instagram <ExternalLink size={12} />
                            </a>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePlay(reel)}
                              aria-label={`Play ${label}`}
                              className="w-14 h-14 rounded-full bg-[#175cff] hover:bg-blue-500 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                            >
                              <Play size={22} fill="currentColor" className="ml-0.5" />
                            </button>
                            <div className="space-y-1">
                              <p className="text-sm font-bold text-white leading-snug line-clamp-2">{label}</p>
                              <p className="text-[11px] text-blue-100/80">
                                {reel.videoUrl ? "Play preview in page" : "Load official Instagram player"}
                              </p>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center justify-center gap-1.5 text-[10px] text-blue-200/80">
                        <ShieldCheck size={12} />
                        <span>{reel.videoUrl ? "Hosted preview available" : "Privacy-first lazy embed"}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Compact Card Footer */}
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0d2240] truncate">{label}</p>
                    <p className="text-[10px] font-mono text-slate-400 truncate">/{reel.shortcode}</p>
                  </div>
                  <a
                    href={reel.reelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#175cff] hover:underline shrink-0"
                  >
                    Instagram <ExternalLink size={11} />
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
