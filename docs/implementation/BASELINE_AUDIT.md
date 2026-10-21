# Cenexa Systems baseline audit

Date: 2026-10-21

## Repository and framework

- Next.js 15.5.23 App Router, React 19 and TypeScript.
- Styling uses Tailwind plus a large shared `src/app/corporate.css` system and `globals.css` tokens.
- Existing animation stack includes GSAP and ScrollTrigger in `src/components/landing/hero-scene.tsx`; Lenis is present in dependencies and `smooth-scroll.tsx` but is not used by the route shell.
- Existing approved-looking assets include `public/images/cenexa-character.webp`, its PNG variant and eight country flags. The globe is an inline SVG illustration.
- Shared header and footer already exist in `src/components/cenexa-header.tsx` and `src/components/cenexa-footer.tsx`.
- `src/components/landing/testimonials.tsx` is a data-free placeholder and must not be presented as proof.

## Current routes

`/`, `/about`, `/services`, `/services/website-development`, `/services/custom-software`, `/services/billing-software`, `/services/ai-automation`, `/services/whatsapp-chatbot`, `/services/digital-marketing`, `/industries`, `/global-presence`, `/portfolio`, `/process`, `/faq`, `/contact`, `/careers`, `/privacy`, `/terms`, `/cookies`.

## Current defects

- All routes except `/` render `RoutePlaceholder`; service pages are not independent content pages.
- The home hero is a compressed fixed-height cinematic composition with absolutely positioned cards; this is the source of the reported overlap risk.
- Header/footer exist but footer social links, newsletter and WhatsApp destinations are intentionally unconfigured.
- No sitemap, robots file, canonical metadata, per-route metadata or structured data.
- No real enquiry delivery endpoint; no client-supplied careers Google Form URL; no approved reviews, video testimonials, case studies, team profiles, social URLs, legal text or office details.
- No client DOCX named `Cenexa_Systems_Website_Content_and_Requirements(1).docx` was found under the workspace or user profile. The user-provided requirements in this task are the current content authority.
- The workspace is not a Git repository (`git status` returns “not a git repository”), so no commit history or tracked/untracked diff can be inspected.

## Existing checks

- `npm run typecheck` passes.
- `npm run lint` passes, but is slow in this workspace.
- `npm run dev` starts Next on port 3000; the stale prior process had to be restarted before the endpoint returned HTTP 200.
- Production build and browser route matrix were not yet run at baseline.

## Acceptance gaps to close

Shared architecture and real route content, responsive layout, contact form states, cookie consent, truthful client-dependency messaging, SEO files, route metadata and browser/build validation.
