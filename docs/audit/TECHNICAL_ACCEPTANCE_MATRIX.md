# Technical Acceptance Matrix

| Area | Required acceptance | Evidence | Status | Next validation |
|---|---|---|---|---|
| Framework | Maintainable SEO-capable frontend | Next.js 15 App Router, React 19, TypeScript, Tailwind | VERIFIED COMPLETE | Preserve stack while adding routes. |
| Type safety | TypeScript check passes | `npm run typecheck` exited 0 on 15 Oct 2026 | VERIFIED COMPLETE | Repeat after each implementation phase. |
| Lint | Non-interactive lint pass | `npm run lint` opened ESLint setup prompt and exited 1 | BROKEN | Add/confirm ESLint configuration and run CLI non-interactively. |
| Production build | Successful build | `npm run build` was started, but the captured command did not return a completion/exit result during audit | UNVERIFIED | Run once without overlapping build processes and record output. |
| Route coverage | 19 routes | Only `/` source exists | MISSING | Implement and direct-test every route. |
| Metadata | Unique title/description/canonical/OG/Twitter per page | Root metadata is generic workspace copy in `src/app/layout.tsx`; no canonical/OG/sitemap/robots found | BROKEN | Add route metadata and SEO files. |
| Structured data | Organization, WebSite, Service, FAQPage, BreadcrumbList, LocalBusiness where applicable | No JSON-LD found | MISSING | Add validated schema. |
| Forms | Required fields, validation, consent, loading/success/failure, spam protection, endpoint | No forms found | MISSING | Confirm endpoint and implement. |
| Consent/tracking | Consent-aware GA4/GTM/Meta Pixel and events | No scripts or consent code found | MISSING | Confirm IDs/policy and verify event firing. |
| Accessibility | WCAG 2.1 AA, semantic landmarks, skip link, labels, focus, keyboard, 44px targets | Focus CSS and some ARIA labels exist; no full test evidence | PARTIALLY IMPLEMENTED | Run automated and manual keyboard/screen-reader checks. |
| Reduced motion | Same information/functionality without motion | CSS and GSAP media-query guards found | PARTIALLY IMPLEMENTED | Browser-test all pinned components with reduced motion. |
| Responsive | 320px upward, tablet/desktop transformations, no horizontal overflow | Tailwind breakpoints and mobile classes exist; no measured/browser evidence | UNVERIFIED | Test at 320, 375, 768, 1024, 1440, 2560. |
| Performance | LCP <2.5s, INP <200ms, CLS <0.1, Lighthouse targets | No measurements | UNVERIFIED | Run Lighthouse/Web Vitals on production build from representative regions. |
| Images/fonts | Optimized assets, lazy loading, max two font families, low layout shift | No raster assets; Google Fonts CSS import; no `next/image` evidence | MISSING | Add approved assets, optimized loading, and font strategy. |
| Links | No broken links; route-aware CTAs | Current footer links all use `#top`; most required routes absent | BROKEN | Add links and run crawl/direct-navigation checks. |
| Security | HTTPS, no secrets, spam protection, hosting headers | No hosting/security header config found | UNVERIFIED | Validate deployment configuration and endpoint boundary. |
| Browser support | Latest two desktop versions, Android 9+, iOS 15+, Samsung Internet | No cross-browser test report | UNVERIFIED | Test supported browser/device matrix. |

Repository hygiene note: the workspace also contains `package-lock-broken.json`, `node_modules-broken`, `.next-broken`, `.next-build-conflict`, `.next-cinematic-build`, and `.next-final-build`. These were not used as application evidence and should be reviewed before release packaging.
