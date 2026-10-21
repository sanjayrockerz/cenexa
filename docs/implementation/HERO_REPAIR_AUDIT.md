# Cenexa Hero Repair Audit

Date: 2026-10-21

## Scope

Audited the live App Router homepage at `http://localhost:3000/`, the hero scene, shared layout, CSS cascade, GSAP/ScrollTrigger lifecycle, Lenis integration, and floating utilities before making the repair.

## Root causes found

1. The hero geometry was being rewritten by several late, duplicated media-query blocks in `src/app/corporate.css`. Laptop widths could enter a tablet-style flex column even though the scene still used desktop card coordinates.
2. `.cx-hero-scene` was allowed to shrink inside the stacked flex layout. The scene height therefore no longer matched the absolute card coordinate system, causing cards to fall outside the intended composition.
3. The six cards used independent absolute coordinates, while higher-specificity `.cx-hero--cinematic` rules reset WhatsApp and Digital Marketing to older positions. This produced the 1280px and 1024px collisions.
4. AI Automation was hidden by an older `max-width:1199px` rule at laptop/tablet sizes, so the required six-card composition was incomplete.
5. Market markers used percentage anchors that placed USA, Kuwait and Qatar too close at laptop widths. The repaired laptop cascade gives the affected markers explicit scene-relative anchors.
6. The homepage rendered the hero directly into the newer landing sections without the existing `GlobalMarketsStrip`, so the intended hero-to-trusted-markets transition was missing from the document flow.
7. The old `02 / 05` application showcase is compile-time disabled in `src/components/full-landing.tsx`; it was not a current rendered section, but leaving it disabled prevents the miniature duplicate from returning.
8. The hero GSAP system was already scoped with `gsap.context`, `gsap.matchMedia`, one Lenis instance and one master ScrollTrigger. It needed breakpoint alignment, explicit initial/release labels, and a refresh after layout/font readiness rather than a second animation system.

## Repair decisions

- Use a two-column scene from the effective 900px CSS viewport upward; use a normal-flow stacked scene below that breakpoint.
- Give the laptop scene a fixed, non-shrinking coordinate canvas large enough to contain all six cards.
- Keep the globe, character, card layer, connection layer and market marker layer independent.
- Preserve one GSAP master timeline and use `prefers-reduced-motion` static final state.
- Render the trusted markets strip directly after the hero.
- Keep the floating back-to-top/cookie utilities shared and non-blocking.

## Files inspected/changed

- `src/app/corporate.css`
- `src/components/landing/hero-scene.tsx`
- `src/components/full-landing.tsx`
- `src/components/smooth-scroll.tsx`
- `src/components/corporate-page.tsx`
- `src/components/interactive-site.tsx`
- `src/components/landing/sections.tsx`

