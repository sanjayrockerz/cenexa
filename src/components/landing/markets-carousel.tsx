"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { internationalMarkets } from "@/data/site";

const COUNT = internationalMarkets.length; // 11
const LOOP_ITEMS = [...internationalMarkets, ...internationalMarkets, ...internationalMarkets];
const AUTOPLAY_MS = 2500;
const SLIDE_DURATION_MS = 500;

export function MobileMarketsCarousel() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState<number>(COUNT);
  const [animate, setAnimate] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isTouching, setIsTouching] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dragPx, setDragPx] = useState(0);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const horizontalDragRef = useRef(false);

  useEffect(() => {
    const mobileMq = window.matchMedia("(max-width: 680px)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      setIsMobile(mobileMq.matches);
      setReducedMotion(motionMq.matches);
    };
    sync();

    mobileMq.addEventListener("change", sync);
    motionMq.addEventListener("change", sync);
    return () => {
      mobileMq.removeEventListener("change", sync);
      motionMq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isMobile || !isInView || isTouching || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setAnimate(true);
      setIndex((prev) => {
        if (prev >= COUNT * 2) return COUNT;
        return prev + 1;
      });
    }, AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [isMobile, isInView, isTouching, reducedMotion]);

  const handleTransitionEnd = () => {
    if (index >= COUNT * 2 || index < COUNT) {
      setAnimate(false);
      setIndex(((index % COUNT) + COUNT) % COUNT + COUNT);
    }
  };

  useEffect(() => {
    if (!animate) {
      const id = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setAnimate(true));
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [animate]);

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    horizontalDragRef.current = false;
    setIsTouching(true);
    setAnimate(false);
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const t = e.touches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (!horizontalDragRef.current && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
      horizontalDragRef.current = true;
    }
    if (horizontalDragRef.current) {
      setDragPx(dx);
    }
  };

  const finishTouch = () => {
    if (horizontalDragRef.current) {
      setAnimate(!reducedMotion);
      if (dragPx <= -36) {
        setIndex((prev) => (prev >= COUNT * 2 ? COUNT : prev + 1));
      } else if (dragPx >= 36) {
        setIndex((prev) => (prev <= 0 ? COUNT : prev - 1));
      }
    }
    touchStartRef.current = null;
    horizontalDragRef.current = false;
    setDragPx(0);
    setIsTouching(false);
  };

  const translatePercent = -(index * 100) / 3;
  const transform =
    dragPx !== 0
      ? `translate3d(calc(${translatePercent}% + ${dragPx}px), 0, 0)`
      : `translate3d(${translatePercent}%, 0, 0)`;

  return (
    <div
      ref={rootRef}
      className="cx-market-carousel"
      data-active-index={((index % COUNT) + COUNT) % COUNT}
      aria-roledescription="carousel"
      aria-label="Markets served"
    >
      <div
        className="cx-market-carousel__viewport"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={finishTouch}
        onTouchCancel={finishTouch}
      >
        <ul
          className="cx-market-carousel__track"
          onTransitionEnd={handleTransitionEnd}
          style={{
            transform,
            transition:
              animate && !reducedMotion && dragPx === 0
                ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.25, 0.8, 0.25, 1)`
                : "none",
          }}
        >
          {LOOP_ITEMS.map((market, idx) => (
            <li
              key={`${market.code}-${idx}`}
              className="cx-market-item cx-market-carousel__slide"
              aria-hidden={idx < index || idx >= index + 3}
            >
              <span className="cx-market-flagpole" aria-hidden="true">
                <span className="cx-market-flagpole__mast" />
                <Image
                  className="cx-market-flagpole__flag"
                  src={market.flagSrc}
                  alt=""
                  width={72}
                  height={48}
                />
                <span className="cx-market-flagpole__base" />
              </span>
              <span className="cx-market-name">{market.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
