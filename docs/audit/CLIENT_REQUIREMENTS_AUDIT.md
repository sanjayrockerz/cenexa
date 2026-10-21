# Cenexa Systems — Client Requirements Audit

Audit date: 15 October 2026

Source of truth: `C:\Users\motis\Downloads\Cenexa_Systems_Website_Content_and_Requirements.docx`, version 1.0 draft, including Part E and the final “Cenexa Changes” section. Status vocabulary is restricted to the client-approved set.

## Current-state summary

The repository is a Next.js 15 App Router prototype with one implemented URL (`/`). It presents a digital-product-studio landing page and a client-side workspace demo. It does not yet implement the Cenexa corporate sitemap, approved copy, lead forms, country coverage, legal pages, analytics, or external integrations.

Roll-up below uses 87 grouped audit records (not every sentence in the DOCX counted as a separate record):

| Status | Count | Meaning in this audit |
|---|---:|---|
| VERIFIED COMPLETE | 4 | Directly evidenced in source or a passing repository check. |
| PARTIALLY IMPLEMENTED | 13 | A related implementation exists, but it does not satisfy the complete requirement. |
| MISSING | 48 | No implementation or evidence found. |
| BROKEN | 5 | Present but demonstrably incorrect/non-functional in source or validation. |
| BLOCKED BY CLIENT INPUT | 10 | Cannot be completed correctly without named client material or decision. |
| UNVERIFIED | 7 | Requires runtime, browser, external-service, or measurement evidence not available from the repository audit. |

## Traceable checklist

| Source section | Requirement | Current evidence | Status | Gap / required action |
|---|---|---|---|---|
| A1–A2 | Credible global technology + growth company; explain six services; drive enquiries | `/src/components/landing.tsx` describes a product studio and has no enquiry form; six named service pages are absent | PARTIALLY IMPLEMENTED | Reframe content and build the required conversion paths. |
| A3 | Audience-specific clarity for SMB owners, operations/IT, marketing heads, and vertical businesses | General product-studio messaging only | MISSING | Add audience-relevant benefits and industry examples. |
| A4 | 11 market categories | Source uses India, Malaysia, Singapore in rendered sections | PARTIALLY IMPLEMENTED | Add Singapore, Malaysia, Thailand, Sri Lanka, USA, Canada, Africa, UAE, Kuwait, Qatar, Australia; preserve Africa as regional. |
| B6 | 19-route sitemap | Only `/src/app/page.tsx` exists | MISSING | Implement all required routes in the route matrix. |
| B7 | Sticky header with Home, Services dropdown, Industries, Portfolio, About, Contact, language selector, consultation CTA, WhatsApp | Header in `cinematic-product-experience.tsx` has anchor links for Services/Work/Solutions/Process and a demo button | PARTIALLY IMPLEMENTED | Replace anchors with real routes and required controls. |
| B7 | Mobile full-screen menu | Mobile menu exists in `cinematic-product-experience.tsx` | PARTIALLY IMPLEMENTED | Add all route links, focus handling, and route-aware state. |
| B7 | Footer company line, service/company/market/contact columns, social and legal links | `landing.tsx` footer has generic text and India/Malaysia/Singapore only; every link uses `#top` | BROKEN | Build the required footer and real destinations. |
| B7 | Floating WhatsApp, back-to-top, cookie consent | No implementation or configured number found | MISSING | Add only after WhatsApp number and consent behavior are confirmed. |
| C8 | Approved hero headline, subheadline, two buttons, 11-market trust line | Rendered hero says “We build digital products that move businesses”; buttons are “Start a project” and “Explore our work”; trust line names three markets | BROKEN | Use exact approved copy and correct CTA targets. |
| C8 | Six home service cards | Existing capability sections contain four broad categories and non-route visuals | PARTIALLY IMPLEMENTED | Add six client-defined cards and links. |
| C8 | Why Cenexa five-point proof section | Generic “capability/context” content exists; client copy is absent | PARTIALLY IMPLEMENTED | Replace with approved five-point content. |
| C8 | Counters use real values only | No client counters found; some visual demo values exist | BLOCKED BY CLIENT INPUT | Obtain approved figures or omit placeholders. |
| C8 | Industries, process, testimonials, featured work, final CTA | Process/work/markets visuals exist; industries, approved testimonials and real work do not | PARTIALLY IMPLEMENTED | Implement requested order and approved evidence. |
| C9–C23 | Page-wise copy for About, overview, six services, Industries, Global Presence, Portfolio, Process, FAQ, Contact, legal | No corresponding routes or page content | MISSING | Implement from the DOCX without inventing claims. |
| C13 | Billing tax/currency compatibility must be confirmed before public claims | Demo billing UI contains INR values in `cinematic-product-experience.tsx` and `business-systems.tsx` | BROKEN | Remove/label demo currency until compatibility is confirmed. |
| C15 | Official WhatsApp Business Platform wording must be confirmed | No WhatsApp integration or confirmation found | BLOCKED BY CLIENT INPUT | Confirm official platform usage before publishing that claim. |
| C16 | Digital marketing includes shooting, editing, scripting, Meta page handling, Meta ads | Existing growth copy is broad; five-category service page absent | PARTIALLY IMPLEMENTED | Add all five categories, media gallery, results only with permission. |
| C18 | Interactive/illustrated map plus 11 country cards | `markets-section.tsx` renders India/Malaysia/Singapore only | PARTIALLY IMPLEMENTED | Expand markets and contact-prefilled actions. |
| C19 | Portfolio filters and 3–6 approved projects | Four demonstrative direction cards explicitly say no fabricated claims; no filter route | PARTIALLY IMPLEMENTED | Replace with approved projects or clearly keep prelaunch state. |
| C21 | FAQ accordion, one answer open | No FAQ route or accordion found | MISSING | Add keyboard-accessible accordion. |
| C22 | Contact fields, consent, validation, endpoint, WhatsApp/call/email/booking | No form, endpoint, validation, booking, or contact details found | MISSING | Confirm destination and client contact details, then implement states. |
| Final changes | Admin-editable Google review and video testimonials | No CMS/admin/data source; scope excludes backend/CMS/admin | BLOCKED BY CLIENT INPUT | Record as scope conflict; choose static config, CMS phase, or external source. |
| Final changes | Enquiry sent directly to WhatsApp `9994981576` | Number does not occur in repository | BLOCKED BY CLIENT INPUT | Confirm country code, click-to-chat destination, privacy, and whether direct submission is technically acceptable. |
| Final changes | Separate internship/job page using Google Form, resume attachment, email delivery | No careers route or Google Form URL | BLOCKED BY CLIENT INPUT | Obtain real form URL and confirm file/email configuration. |
| Final changes | Remove/discuss many scrolling effects | Multiple pinned/scrubbed GSAP scenes are active in source | PARTIALLY IMPLEMENTED | Review with client; simplify to essential motion only. |
| D24 | Frontend-only scope; backend/CMS out of scope | `next.config.ts` and package show frontend only; no backend | VERIFIED COMPLETE | Scope is technically reflected, but conflicts with admin-editability request. |
| D24 | Form posts to endpoint/third-party service | No endpoint or service configured | MISSING | Choose and configure endpoint. |
| D25 | Recommended stack open | Actual stack is Next.js, React, TypeScript, Tailwind, Framer Motion, GSAP, Lenis | VERIFIED COMPLETE | Stack is established; align implementation with requirements. |
| D26 | Light theme, tokens, consistent icon system, supplied logo/favicon/OG image | Tokens exist; inline SVG logo exists; no favicon/OG image/assets found | PARTIALLY IMPLEMENTED | Complete brand asset package and token cleanup. |
| D26 | Typography scale and mobile-first breakpoints | Manrope/DM Sans plus Tailwind breakpoints exist | PARTIALLY IMPLEMENTED | Validate against 320px–2560px and client scale. |
| D27 | Required reusable global components | Some UI primitives exist; forms, cookie banner, breadcrumbs, 404, map, testimonial slider absent | PARTIALLY IMPLEMENTED | Build missing components and route them consistently. |
| D28 | Page section structures | Existing sections are product-studio sections, not the client page structures | PARTIALLY IMPLEMENTED | Recompose around client sitemap. |
| D29 | English launch, translation-ready, language selector, phone country picker, RTL-ready logical CSS | No language selector/i18n/phone picker/RTL system found | MISSING | Decide Arabic timing and establish translation-ready data. |
| D30 | Metadata, canonical, OG/Twitter, sitemap, robots, JSON-LD, alt/internal links | Root metadata is generic and no SEO files/schema found | MISSING | Implement metadata per route and structured data. |
| D31 | GA4/GTM/Meta Pixel event placeholders after consent | No tracking or consent implementation found | MISSING | Confirm IDs and consent policy, then wire events. |
| D32 | LCP/INP/CLS and Lighthouse targets | No measured report found | UNVERIFIED | Run mobile Lighthouse/Web Vitals after routes and assets exist. |
| D33 | WCAG 2.1 AA, skip link, labelled forms, focus, reduced motion | Focus-visible CSS and reduced-motion CSS exist; no skip link/forms; runtime behavior untested | PARTIALLY IMPLEMENTED | Complete and test accessibility. |
| D34 | Spam protection, HTTPS/security headers, no secrets | No forms/headers/hosting config found | UNVERIFIED | Validate at deployment boundary and after endpoint choice. |
| D35 | Supported browsers, widths, slow 4G | No cross-browser/device report found | UNVERIFIED | Execute matrix during release QA. |
| D36 | Purposeful 200–500ms motion, no unpausable autoplay | Motion is extensive and includes pinned scrubbing; no autoplay media found | PARTIALLY IMPLEMENTED | Reduce and validate motion hierarchy. |
| D37 | Easy content changes, reusable templates, README/handover | Content is embedded in TSX; no README or CMS-ready content model found | MISSING | Move approved content to structured data and document handover. |
| E38–E42 | Deliverables, timeline, client inputs, acceptance criteria, open questions | No delivery/test/handover docs; client inputs remain placeholders in DOCX | BLOCKED BY CLIENT INPUT | Resolve inputs and plan delivery validation. |

## Explicit recommendations (not client requirements)

- Use a single structured content model for services, markets, industries, FAQs, and portfolio records so the frontend remains CMS-ready without silently adding a CMS.
- Keep one dark/navy section only if it clarifies the technology/system story; use blue, white, navy, and restrained accents elsewhere.
- Replace decorative pinned sequences with a small number of scroll-reveal, hover, counter, and state-transition moments, all preserving content when reduced motion is enabled.

