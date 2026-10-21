# Cenexa landing reconstruction — 17 October 2026

## Scope and reference

Rebuilt the landing page and shared header/footer against the supplied 1536 × 1024 mockup, after inspecting the client DOCX, existing audits, source, dependencies and animation code. The screenshot takes precedence over older workspace branding. Real React components and responsive CSS implement the layout; the screenshot is not used as the page or as a background.

At 1536px wide, the live page uses normal reading proportions rather than shrinking the entire landing page into the 1024px reference canvas. The hero is 500px tall, the headline is 56px, service cards and footer text are readable at 100% browser zoom, and the full landing page measures 1,677px. Six service cards remain in one desktop row. The globe is a layered SVG sphere with continents, meridians, latitude lines and an orbital line behind the transparent character.

Open `/` for the production layout; `/?reference=1` enables the numbered annotations, brackets and colour/type panel at widths of 1400px and above. Annotations never appear by default.

The active hero has one scoped GSAP movement of 5px with cleanup. No pins, Lenis instances or new global tickers were introduced. Reduced motion renders the static scene. Older scene and line-art sources are preserved, but are not used in the new reference composition.

## Organization and preservation

- `src/components/landing.tsx`: page composition.
- `src/components/landing/`: hero/scene, markets/services/industries, portfolio/process, testimonials/CTA, shared visual primitives and reference annotations.
- `src/app/corporate.css`: centralized tokens and responsive rules, separate from preserved legacy styles.
- `src/data/site.ts`: full approved service copy remains; compact screenshot descriptions were added for homepage cards.

This workspace has no Git repository. Original source, package manifest and Next config were archived before editing in `.codex-backups/pre-reference-reconstruction.zip`. Existing recovery folders, lockfile and dependencies were preserved. Changes to unrelated components only remove unused imports identified by lint; their behavior is unchanged.

## Verification

## Visual bug diagnosis and correction

The visible “zoomed out / combined pages” defect came from the original compact desktop rules in `src/app/corporate.css`: the hero was fixed at 312px, text was mostly 8–12px, service/work/testimonial sections were compressed to fit a 1,024px full-page canvas, and several desktop containers used hand-tuned widths. The page did not contain other route pages; all visible content belonged to the single homepage component.

The correction adds a shared 1280px desktop container, 96px page gutters, a 500px hero, readable desktop type, consistent card heights and section spacing, and explicit portfolio/process and testimonial grids. The hero scene remains controlled inside its own stage; cards are positioned relative to that stage and the page no longer relies on a fixed full-page height. No active homepage ScrollTrigger pin or Lenis lock was found. The only active hero motion is scoped character movement and it is cleaned up/reduced for reduced-motion users.

The 1024–1199px laptop range now has its own medium layout: 430px hero, readable type and resized scene/cards. It no longer falls back to the old 312px compressed treatment.

- `npm run typecheck`: passed, exit 0.
- `npm run lint`: passed, exit 0, no warnings. The original command opened an interactive setup prompt. It now runs `eslint src` with installed Next.js core-web-vitals and TypeScript rules; no rules were disabled.
- `npm run build`: passed, exit 0; all 22 generated pages completed.
- No original npm test script exists. The reproducible browser regression script is `docs/verification/verify.cjs`.
- Chromium widths tested: 320, 375, 390, 768, 1024, 1280, 1440, 1536, 1920 and 2560px. No horizontal document overflow or clipped primary headings. Desktop widths now use normal page sizing; mobile remains intentionally stacked.
- Verified desktop/mobile navigation, services dropdown, outside dismissal, Escape/focus restoration, consultation navigation, six ordered service links, eleven markets, nine industries, five process steps, six floating interfaces, normal scroll, mid-page refresh, reduced motion and opt-in reference mode.
- All 17 distinct homepage-linked internal destinations returned HTTP 200. This verifies route availability, not completion of the existing secondary route shells.
- No browser console or uncaught page errors during the regression run.
- Desktop, tablet and mobile screenshots were visually reviewed. Physical devices, other browser engines, screen readers and Lighthouse metrics were not tested or claimed.

Set `PLAYWRIGHT_MODULE` to the installed Playwright module path, then run `node docs/verification/verify.cjs` against the running application. `BASE_URL` defaults to `http://localhost:3000`. The existing global Playwright installation was used without adding project dependencies. Detailed results are in `browser-results.json`; screenshots are `desktop-final.png`, `mobile-final.png`, `mobile-first-screen.png`, `tablet-final.png`, and `reference-mode-final.png`.

## Remaining visual differences and dependencies

- The character is a generated recreation, not the original 3D model/render. The globe and interface thumbnails are independent SVG/HTML reconstructions. Exact portfolio photographs and dashboard imagery are unavailable.
- Portfolio cards are explicitly labelled demonstration projects. They are not real client work and have no invented case-study destinations.
- Approved review identities/text, Google rating, video files/URLs and permissions were not supplied. Honest placeholders replace fabricated proof; video controls are disabled until media exists.
- Social URLs and a newsletter endpoint are absent. Social marks are non-link placeholders; newsletter subscriptions are labelled as coming soon rather than accepting fake submissions.
- Consultation links reach the existing `/contact` page. WhatsApp links reach its `#whatsapp` explanation: `9994981576` still needs a confirmed international country code. No booking URLs or delivery/success claims were invented.
- Secondary service, portfolio, legal, contact and other routes remain the existing clearly labelled route shells. Their completion is outside this landing-only reconstruction.
- English is the only configured language and the selector exposes only English.
- The screenshot has five combined floating panels while the written request specifies six. A compact sixth AI Automation panel represents all six services.
- Desktop typography follows the dense reference. Mobile uses larger type, touch targets, reflow and normal vertical scrolling.

## Assets

- `public/images/cenexa-character.webp`: optimized transparent hero, 813 × 900, 112,880 bytes.
- `public/images/cenexa-character.png`: preserved generated source.
- Local flag PNGs came from `https://flagcdn.com/w40/{code}.png` for sg, my, th, lk, us, ca, ae, kw, qa and au. Africa uses a regional globe symbol, not a country flag.
- Existing Manrope/DM Sans fonts and SVG logo are reused.

The built-in image-generation tool created the character using the supplied mockup as its reference. Final prompt:

> Use case: background-extraction / identity-preserve. Create a standalone transparent PNG asset of ONLY the colorful 3D young male character in the center of the supplied website mockup. Reconstruct the same character faithfully: swept navy blue hair, cobalt blue over-ear headphones, round golden orange sunglasses, tan skin, high collar vivid royal blue futuristic jacket with pale blue seams, white chest patch, coral pink backpack straps, his hand holding the strap at his chest. Facing slightly left in three quarter view. Preserve exact style, head proportions, colors, facial features, upper-body pose and attractive glossy 3D rendering of this specific reference character. Frame from above hair to waist, entire arms at sides, no legs needed. Complete regions hidden behind the white UI cards. Transparent background, NO website, NO text, NO cards, NO circles, NO additional objects, NO ground plane. Tight crop around character with tiny transparent margin. This is an isolated website illustration, not a new character design.

## Scroll-driven hero verification (latest)

The desktop hero now uses one scoped GSAP/ScrollTrigger sequence. The hero copy and character/globe remain visible at the top; the six interface cards begin at opacity 0 and emerge in stagger as the visitor scrolls through the hero's sticky range. Once the range completes, the sticky stage releases and the global markets strip (all 11 market pills) becomes the next normal document section. The pinned behavior is limited to `.cx-hero`, has no `pin-spacer`, and is disabled below 1024px and for reduced-motion users, where cards remain visible in the responsive layout.

Latest browser checks at the local app (`http://localhost:3000/`): initial hero cards hidden; mid-scroll cards visible with the character held in place; after the sequence, `Trusted by businesses across 11 markets` and all 11 pills visible; no horizontal overflow. `npm run typecheck`, `npm run lint`, and `npm run build` pass.

## Premium hero upgrade

The hero ecosystem now includes five SVG connection paths, a staggered connection reveal, and distinct mini interface states: website preview, software dashboard, billing invoice rows with due/paid state, AI trigger-to-result workflow, WhatsApp bubbles with quick actions, and marketing social/analytics preview. The existing character and globe remain the focal point; no replacement 3D model was introduced. Desktop, mobile and reduced-motion behavior keep the same six service destinations and eleven-market strip.
