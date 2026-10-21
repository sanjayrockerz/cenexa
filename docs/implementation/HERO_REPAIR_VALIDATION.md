# Cenexa Hero Repair Validation

Date: 2026-10-21

## Browser target

Validated the local application at `http://localhost:3000/` in Edge using explicit responsive viewport overrides. The tab was checked after navigating away from the deployed Vercel URL to ensure the measurements were from the local source.

## Geometry probes

The probe measured every `[data-scene-card]`, every `.cx-scene-market`, the hero bounds, body width and pairwise rectangle intersections.

| Requested viewport | Effective CSS width | Cards visible | Card collisions | Market collisions | Horizontal overflow |
| --- | ---: | ---: | --- | --- | --- |
| 1440 x 900 | 1309 | 6 | None | None | None |
| 1280 x 800 | 1163 | 6 | None after final cascade | None | None |
| 1024 x 768 | 931 | 6 | None after final cascade | None | None |
| 768 x 1024 | 698 | 6 | None | None | None |
| 430 x 932 | 391 | 6 | None | None | None |
| 390 x 844 | 355 | 6 | None | None | None |

The effective CSS width differs from the requested browser window width because the browser chrome and scrollbar are outside the page viewport; breakpoint testing used the actual `innerWidth` reported by the page.

## Animation checks

- One hero master timeline remains in `hero-scene.tsx`.
- Timeline labels now include `initial`, `characterActivation`, `firstServices`, `remainingServices`, `networkActivation`, `settle` and `release`.
- Desktop pinning is limited to the two-column breakpoint (`min-width:900px`).
- Tablet/mobile use a normal-flow presentation without a long pinned sequence.
- `gsap.context()` and `gsap.matchMedia()` cleanup remain in place for StrictMode/unmount safety.
- `ScrollTrigger.refresh()` runs after the first frame and after `document.fonts.ready` when available.
- Reduced motion uses the completed static state.

## Face/card collision repair

- The character now has an explicit protected stacking layer (`z-index:5`); service cards remain on `z-index:4`.
- WhatsApp and Digital Marketing are reserved in an outer-right lane at desktop/laptop widths, with a deliberate vertical gap.
- At 1440x900, the measured character rectangle does not intersect either WhatsApp or Digital Marketing, and the two card rectangles do not intersect each other.
- A browser screenshot was captured at 1440x900 and 1280x800 after the repair; the character face remains fully visible and the two lower-right cards are separated.

## Route/flow checks

- The local `/` route loaded successfully.
- HTTP smoke checks returned `200` for all 19 required routes listed in the route matrix: home, corporate pages, six service details and legal pages.
- The hero is followed by the trusted 11-market strip in normal document flow.
- The legacy `02 / 05` showcase remains non-rendering.
- The page retains the shared header, footer, cookie consent and back-to-top utility.

## Console/build status

- `npm run typecheck`: passed.
- `npm run lint`: passed with no warnings after the final cleanup.
- `npm run build`: passed; all 24 App Router routes prerendered successfully.
- Browser console errors on the local homepage: none observed.
- The local dev server returned HTTP 200 for `/` and all exercised routes. Its only observed request warning was the existing missing `/sw.js` request, not a hero runtime exception.
- `npm test` is not configured in `package.json`, so no test suite was available to run.

## Remaining blockers

- No approved Google review/video CMS or backend delivery endpoint is present in this repository; frontend states remain truthful and do not claim delivery.
- Vercel deployment and git commit are intentionally not performed in this pass because the current request did not authorize release actions.

