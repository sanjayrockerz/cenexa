# Motion and Interaction Audit

## Architecture inventory

| Area | Source evidence | Status | Classification |
|---|---|---|---|
| Lenis | `src/components/smooth-scroll.tsx`: one local `new Lenis`, GSAP ticker, cleanup on unmount | PARTIALLY IMPLEMENTED | B — useful only if the client accepts smooth scroll; runtime behavior unverified. |
| Hero pinned timeline | `cinematic-product-experience.tsx`: ScrollTrigger pin, scrub, `+=1500` mobile / `+=2400` desktop | PARTIALLY IMPLEMENTED | C — decorative/strong visual; client explicitly asked to remove/discuss many effects. |
| Ecosystem pinned timeline | `cinematic-ecosystem.tsx`: pinned stage, five-state scrub, clickable jump | PARTIALLY IMPLEMENTED | C — useful storytelling candidate but high complexity and unverified on touch. |
| Business systems pinned timeline | `business-systems.tsx`: pinned stage and scroll-linked panels | PARTIALLY IMPLEMENTED | C — decorative/product-demo choreography. |
| Capabilities reveal | `capabilities-section.tsx`: one trigger per panel, opacity/scale/translate | PARTIALLY IMPLEMENTED | B — can explain focus, but hidden states require runtime validation. |
| Selected work reveals | `selected-work.tsx`: scrubbed scale/opacity and metadata reveal | PARTIALLY IMPLEMENTED | C — decorative until real portfolio content exists. |
| Process state | `process-section.tsx`: ScrollTrigger changes active stage; no pin | PARTIALLY IMPLEMENTED | A/B — useful if retained as a simple progress cue. |
| Markets lines/nodes | `markets-section.tsx`: line draw and node reveal | PARTIALLY IMPLEMENTED | C — not useful until all 11 markets are represented. |
| Framer Motion | `landing.tsx` has an unused `Capabilities` function with a local transition | UNVERIFIED | C — not part of the active rendered composition. |
| Reduced motion | CSS disables transitions/animations; several GSAP components early-return on media query | PARTIALLY IMPLEMENTED | A — content fallback and touch/readability still need browser proof. |

## Risks

- `next.config.ts` enables React StrictMode. The GSAP components use `gsap.context(...).revert()` in most places, which is positive, but only runtime inspection can prove no duplicate triggers after the development double-mount cycle.
- Lenis is initialized once in the active `SmoothScroll` wrapper, but global `ScrollTrigger.update()` coupling and multiple child timelines need runtime validation after resize and route changes.
- Pinned stages use long synthetic scroll distances and `overflow-hidden`; mobile usability at 320px and touch interruption are unverified.
- Some content is initially hidden with GSAP (`autoAlpha: 0`). Reduced-motion and failed-script paths must guarantee all content remains visible.
- No browser console, ScrollTrigger marker, mobile resize, or reduced-motion test results were available in the repository.

## Recommended hierarchy

1. Essential: immediate, lightweight menu open/close; focus/hover/press feedback; a restrained process progress cue; optional once-only counter animation.
2. Useful but simplify: service-card hover lift, portfolio filter transition, FAQ open/close, subtle section fade-up.
3. Remove or discuss: multiple full-screen pinned product scenes, scrubbed ecosystem transformations, decorative orbit/grid effects, and any motion that delays access to copy or CTAs.
4. Reduced motion: disable Lenis, pinning, scrubbing, parallax, blur, and decorative reveals while rendering the same content in its final state.

