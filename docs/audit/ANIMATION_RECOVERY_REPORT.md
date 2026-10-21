# Animation Recovery Report

Date: 17 October 2026  
Scope: active homepage hero and its scroll behavior  
Baseline: source and client requirements inspected before editing. The workspace is not a Git repository, so tracked-change status could not be established. Existing recovery/build folders were left untouched.

## Findings and reproduction

| Finding | Reproduction / evidence | Root cause | Relevant source | Correction / verification |
|---|---|---|---|---|
| Baseline browser state | The development server was started with `npm run dev`. Initial browser navigation timed out; the first successful browser inspection happened after the visual rewrite. | Not established. The before-change browser state was not captured, so no pre-existing runtime issue is claimed. | `src/app/page.tsx`, `src/components/landing.tsx` | Needs a clean baseline capture if the pre-change state must be compared. |
| Hero headline too large for the first viewport | At 1650x920, after restoring the in-progress export regression and before the type-scale adjustment, the existing headline occupied seven lines and continued below the viewport. | The active H1 used a 7vw scale up to 6.4rem inside an 11-character width. | `src/components/landing.tsx` | Reduced it to a 36-60px fluid size with a 15-character measure and blue emphasis on the approved ending. The final desktop screenshot showed a four-line heading with both CTAs visible. |
| Runtime error during this recovery | Open `http://localhost:3000/` after the initial visual component rewrite. Next.js displayed `Element type is invalid` in `PortfolioSection`. | The rewrite temporarily removed the named `CapabilityVisual` export still imported by `landing.tsx`. This was introduced during this task, not a pre-existing issue. | `src/components/homepage-visual.tsx`, `src/components/landing.tsx` | Restored the export. Reload then rendered the homepage; the error overlay disappeared and the page’s service, markets, portfolio, process, testimonials and CTA sections appeared in the accessibility tree. |
| Legacy pinned scenes in source | Source search finds pinned GSAP timelines in `cinematic-product-experience.tsx`, `cinematic-ecosystem.tsx`, and `business-systems.tsx`. | Those files are not imported by the active `/` composition. Their live trigger behavior was not exercised on the homepage. | `src/components/cinematic-product-experience.tsx`, `src/components/cinematic-ecosystem.tsx`, `src/components/business-systems.tsx` | Active hero uses one normal-flow controller. Legacy files were preserved. Browser verification of those inactive scenes remains unperformed. |
| Lenis integration | `SmoothScroll` contains a single Lenis instance and GSAP ticker bridge; it is not mounted by the active root layout. | No duplicate active Lenis instance was found on `/`. The global behavior was not tested on other routes. | `src/components/smooth-scroll.tsx`, `src/app/layout.tsx` | No second instance introduced. Broader route coverage remains unverified. |
| 3D character and globe assets | `public/Futuristic Global Growth Landing Page.png` is a static scene reference. No GLB/glTF model or layered character asset was found. The user-provided mockup is separate visual guidance. | A production 3D asset is unavailable in this project. A flattened image is not an interactive character or globe. | `public/`, `src/components/homepage-visual.tsx` | Use a hand-authored SVG character and lightweight inline SVG globe as a clearly illustrative fallback; no package or invented asset path added. |

## Architecture and behavior

- The active hero remains in normal document flow. No pin, synthetic scroll distance, or nested trigger is used; the following homepage content follows naturally.
- `HomepageVisual` owns one GSAP timeline with the requested labels: `lineArt`, `characterActivation`, `serviceAssembly`, `globeReveal`, `marketActivation`, and `sceneRelease`.
- The timeline scrubs over the visual's existing scroll range on desktop only. It controls character color activation, six HTML/CSS interface cards, the illustrative globe, the market strip, and its progress indicator.
- Mobile and `prefers-reduced-motion` skip GSAP entirely and render the full static scene, all six services, all eleven market categories, and CTAs.
- The timeline is scoped with `gsap.context` and reverted on cleanup for StrictMode remount safety. It does not create a Lenis instance or global RAF loop.
- All service cards remain visible when JavaScript is unavailable. The hero uses no external model, media, or screenshot as a substitute for an interactive scene.
- The markets strip is part of the hero visual, immediately after the scene; it is not duplicated as a second strip. The next section is the six-service overview.

## Runtime and source verification status

- Pre-change desktop/mobile browser behavior: **unverified**; the browser did not connect until after implementation began.
- Post-fix desktop browser: **verified** at the available 1650x920 viewport. The temporary runtime error cleared; the full homepage and all six service previews and eleven market labels appeared in the accessibility tree.
- Forward and reverse desktop scrolling: **verified** through the hero. The progress bar advanced during scroll, the character returned to its restrained line-art state on reverse scroll, and the market strip and service section entered in document flow without a pinned release gap.
- Mobile, all requested viewport widths, reduced-motion browser emulation, halfway refresh, resize behavior, rapid-scroll interruption, failed network requests, and console log audit: **unverified**.
- `npm run typecheck`: **passed** after the final component changes.
- `npm run build`: **passed** after the final component changes; Next generated all current route pages.
- `npm run lint`: **not runnable non-interactively**. The existing script invokes `next lint`, which opens the first-run ESLint setup prompt; no ESLint configuration exists. No lint configuration was added during this UI task.
- No test script is defined in `package.json`.
- The current Next app tree has the home page plus the client's other 18 required route URLs, contrary to the older route audit. Those 18 route pages render `RoutePlaceholder` shells, so the corporate site is not content-complete.
- The supplied client requirements have unresolved launch dependencies: official WhatsApp platform wording, WhatsApp country code, Africa country list, contact/form endpoint, portfolio permissions, real reviews/videos and admin-editing approach, social/contact details, and legal review. No invented company proof was added.
- This work updates the homepage hero and its market strip, not the placeholder route content. The corporate website remains incomplete.
