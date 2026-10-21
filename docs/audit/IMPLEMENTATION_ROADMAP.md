# Implementation Roadmap

This is a dependency-aware plan, not a redesign performed in this audit.

## 0. Freeze and resolve inputs

- Preserve current prototype as reference until the client approves the new information architecture.
- Resolve phone/WhatsApp international format, email, social links, booking link, form endpoint, Google Form URL, billing compatibility, official WhatsApp platform status, Africa naming, language scope, pricing strategy, legal copy, and content permissions.
- Decide how admin-editable reviews/testimonials will be handled within or outside the frontend-only scope.

## 1. Foundation to preserve and consolidate

- Preserve the working Next.js/React/TypeScript/Tailwind stack and existing inline logo concept only if brand-approved.
- Keep useful primitives from `src/components/ui.tsx`, the blue/off-white token direction, and passing TypeScript configuration.
- Consolidate duplicate homepage compositions and remove dead/unused presentation code after the new route architecture is agreed.
- Establish semantic blue-and-white design tokens, spacing/grid/type scales, button/form states, focus rules, content models, and responsive breakpoints.

## 2. Homepage alignment first

- Replace hero copy exactly with the approved headline, subheadline, two CTA labels and 11-market trust line.
- Make CTA destinations real: consultation/contact and services overview.
- Build six service cards from the client’s copy.
- Add approved Why Cenexa points, industries strip, process preview, featured-work shell, testimonials placeholder state, and final CTA.
- Replace current three-market messaging, generic “product studio” positioning, incorrect footer links, and demo workspace conversion path.

## 3. Route and content implementation

- Create shared layouts for header, footer, legal pages, service detail, industry cards, global market cards, portfolio case studies, FAQ, forms, and CTA strips.
- Implement `/about`, `/services`, six service routes, `/industries`, `/global-presence`, `/portfolio`, `/process`, `/faq`, `/contact`, `/careers`, `/privacy`, `/terms`, and `/cookies`.
- Use structured data files for approved copy and client-supplied content; do not invent figures, testimonials, country offices, or certifications.
- Keep optional blog/country landing-page templates out of phase 1 unless explicitly promoted.

## 4. Conversion and integrations

- Implement contact fields, country-code phone input, multi-service selection, consent, inline validation, loading/success/failure states, spam protection, UTM capture, and chosen endpoint.
- Add click-to-chat WhatsApp with prefilled message only after number/country code is confirmed; track click as consent permits.
- Link careers to the supplied Google Form and verify resume/email behavior in Google’s configuration.
- Add booking, phone, email, social, cookie banner, back-to-top, and floating WhatsApp behavior.

## 5. Motion reduction

- Review current pinned hero/ecosystem/business-system sequences with the client.
- Retain only motion that explains a state change or hierarchy; simplify the rest to CSS/short Framer Motion transitions or native reveals.
- Ensure reduced motion renders all content directly and test StrictMode, resize, touch, keyboard, and route transitions.

## 6. SEO, accessibility, performance, and QA

- Add metadata, canonicals, Open Graph/Twitter cards, sitemap, robots, JSON-LD, breadcrumbs, alt text, internal links, and 404.
- Add consent-aware GA4/GTM/Meta Pixel placeholders and required events after IDs/policy are supplied.
- Establish non-interactive lint, run typecheck/build, then run browser route smoke tests and link crawl.
- Test keyboard/focus/labels/contrast/reduced motion; run Lighthouse and Web Vitals on mobile; test supported browser/device/connection matrix.
- Record only measured LCP/INP/CLS/Lighthouse results; do not infer acceptance from source code.

## 7. Release gate

- No missing routes, broken CTAs, placeholder text, invented proof, console errors, or unapproved claims.
- All client inputs resolved or explicitly excluded from launch scope.
- Forms reach the chosen destination; WhatsApp/call/email/booking links work and are tracked as approved.
- Legal pages and consent behavior are approved for the served markets.
- Handover README, source, deployment/access notes, test report, and unresolved exceptions are delivered.

