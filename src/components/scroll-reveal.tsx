"use client";

import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const REVEAL_GROUP_SELECTORS = [
  ".cx-services-showcase__grid",
  ".cx-work-grid",
  ".cx-showcase-grid",
  ".cx-process-steps",
  ".cx-process-grid",
  ".cx-value-grid",
  ".cx-feature-grid",
  ".cx-market-grid",
].join(", ");

export function ScrollReveal() {
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const legalIllustrations = gsap.utils.toArray<HTMLElement>(
        ".cx-page-hero__art--legal-3d .cx-page-hero__illustration"
      );
      if (legalIllustrations.length) {
        gsap.from(legalIllustrations, {
          y: 16,
          scale: 0.97,
          duration: 0.6,
          ease: "power2.out",
          clearProps: "transform",
        });
      }

      const groups = gsap.utils.toArray<HTMLElement>(REVEAL_GROUP_SELECTORS);
      groups.forEach((group) => {
        const items = Array.from(group.children).filter(
          (child): child is HTMLElement => child instanceof HTMLElement
        );
        if (!items.length) return;

        gsap.from(items, {
          autoAlpha: 0,
          y: 18,
          duration: 0.55,
          stagger: 0.06,
          ease: "power2.out",
          clearProps: "transform,opacity,visibility",
          scrollTrigger: {
            trigger: group,
            start: "top 86%",
            once: true,
            invalidateOnRefresh: true,
          },
        });
      });
    });

    const onLoad = () => ScrollTrigger.refresh();
    if (document.readyState === "complete") {
      ScrollTrigger.refresh();
    } else {
      window.addEventListener("load", onLoad, { once: true });
    }

    return () => {
      window.removeEventListener("load", onLoad);
      ctx.revert();
    };
  }, []);

  return null;
}
