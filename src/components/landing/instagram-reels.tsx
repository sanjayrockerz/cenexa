"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowUpRight, Loader2, Play } from "lucide-react";
import type { InstagramReelEntity, ReelPlacement } from "@/types/admin";

type CardMediaState = "preview" | "loading_embed" | "embed_ready" | "playing_video" | "unavailable";

export function InstagramReelsSection({ placement = "HOMEPAGE" }: { placement?: ReelPlacement }) {
  const [sectionVisible, setSectionVisible] = useState<boolean>(true);
  const [reels, setReels] = useState<InstagramReelEntity[]>([]);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [cardStates, setCardStates] = useState<Record<string, CardMediaState>>({});

  useEffect(() => {
    const pending = Object.entries(cardStates).filter(([, state]) => state === "loading_embed");
    if (!pending.length) return;
    const timer = window.setTimeout(() => {
      setCardStates((current) => {
        const next = { ...current };
        for (const [id] of pending) if (next[id] === "loading_embed") next[id] = "unavailable";
        return next;
      });
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [cardStates]);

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
      className="cx-reels-section cx-public-section bg-white border-t border-slate-100 overflow-x-clip"
      aria-labelledby="reels-heading"
    >
      <div className="cx-container">
        <div className="max-w-2xl">
          <span className="cx-section-pill">CREATIVE SHOWCASE</span>
          <h2
            id="reels-heading"
            className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0d2240] tracking-tight mt-3"
          >
            Creativity in motion.
          </h2>
          <p className="text-slate-600 text-base md:text-lg mt-3 leading-relaxed">
            Explore our creative content, campaigns and digital storytelling.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {reels.map((reel, index) => {
            const state: CardMediaState = cardStates[reel.id] || "preview";
            const embedSrc = `https://www.instagram.com/reel/${reel.shortcode}/embed/`;
            const label = reel.title || `Cenexa Systems Reel ${index + 1}`;

            return (
              <article
                key={reel.id}
                className="cx-reel-card flex min-w-0 flex-col"
              >
                {/* Clean 9:16 portrait video/preview frame */}
                <div className={`relative w-full overflow-hidden rounded-xl bg-[#0b1f40] ${state === "unavailable" ? "min-h-36" : "aspect-[9/16]"}`}>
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
                          <span className="text-xs font-semibold">Loading video…</span>
                        </div>
                      )}
                      {state === "embed_ready" && (
                        <a href={reel.reelUrl} target="_blank" rel="noopener noreferrer" className="absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900">
                          Open on Instagram <ArrowUpRight size={13} className="inline" />
                        </a>
                      )}
                    </>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#0b1f40]">
                      {reel.thumbnailUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={reel.thumbnailUrl}
                          alt={label}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      )}
                      {reel.thumbnailUrl && (
                        <div className="absolute inset-0 bg-slate-950/20" />
                      )}

                      {state === "unavailable" ? (
                        <div className="relative z-10 flex flex-col items-center text-center px-5 space-y-3 text-white">
                          <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
                            <AlertCircle size={20} />
                          </div>
                          <p className="text-xs font-semibold">Preview unavailable in this browser</p>
                          <a
                            href={reel.reelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#0d2240] text-xs font-bold hover:bg-blue-50 transition-colors"
                          >
                            View on Instagram <ArrowUpRight size={13} />
                          </a>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePlay(reel)}
                          aria-label={`Play ${label}`}
                          className="relative z-10 w-12 h-12 rounded-full bg-[#175cff] hover:bg-blue-500 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                        >
                          <Play size={18} fill="currentColor" className="ml-0.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Clean Card Footer: Title + View on Instagram */}
                <div className="pt-3 px-0.5">
                  <p className="text-sm font-bold text-[#0d2240] truncate">{label}</p>
                  <a
                    href={reel.reelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[#175cff] hover:underline"
                  >
                    View on Instagram <ArrowUpRight size={13} />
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
