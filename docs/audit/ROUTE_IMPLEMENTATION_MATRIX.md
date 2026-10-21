# Route Implementation Matrix

Evidence base: `src/app` contains only `page.tsx` and `layout.tsx`; no dynamic route folders, sitemap, or robots files were found.

| Route | Source file | Content status | Functionality | Responsive | Metadata | Remaining work |
|---|---|---|---|---|---|---|
| `/` | `src/app/page.tsx`, `src/components/landing.tsx` | PARTIALLY IMPLEMENTED | PARTIALLY IMPLEMENTED — demo workspace toggle, no enquiry flow | UNVERIFIED | BROKEN — generic root metadata | Align hero, sections, navigation, footer, markets, CTA and real content. |
| `/about` | None | MISSING | MISSING | UNVERIFIED | MISSING | Story, mission, vision, values, optional team, reach CTA. |
| `/services` | None | MISSING | MISSING | UNVERIFIED | MISSING | Six-card overview and consultation strip. |
| `/services/website-development` | None | MISSING | MISSING | UNVERIFIED | MISSING | Implement service template and approved copy. |
| `/services/custom-software` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add industry software examples and CTA. |
| `/services/billing-software` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add features; confirm tax/currency support first. |
| `/services/ai-automation` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add automation examples and CTA. |
| `/services/whatsapp-chatbot` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add capabilities; verify official platform claim first. |
| `/services/digital-marketing` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add five service categories, media gallery, approved results. |
| `/industries` | None | MISSING | MISSING | UNVERIFIED | MISSING | Add eight industry categories and service links. |
| `/global-presence` | None | PARTIALLY IMPLEMENTED — related component only | MISSING — no route or country actions | UNVERIFIED | MISSING | 11-market map/cards and prefilled contact actions. |
| `/portfolio` | None | PARTIALLY IMPLEMENTED — demonstrative cards only | MISSING — no filter/case study route | UNVERIFIED | MISSING | Approved 3–6 projects, filters, case-study model. |
| `/process` | None | PARTIALLY IMPLEMENTED — `process-section.tsx` is homepage-only | MISSING as direct route | UNVERIFIED | MISSING | Five-step page, expectations and FAQ. |
| `/faq` | None | MISSING | MISSING | UNVERIFIED | MISSING | Keyboard accordion and approved answers. |
| `/contact` | None | MISSING | MISSING | UNVERIFIED | MISSING | Form, WhatsApp, call, email, booking, regional cards. |
| `/careers` | None | MISSING | MISSING | UNVERIFIED | MISSING | Separate Google Form page; URL and attachment/email setup required. |
| `/privacy` | None | MISSING | MISSING | UNVERIFIED | MISSING | Legal content reviewed by qualified professional. |
| `/terms` | None | MISSING | MISSING | UNVERIFIED | MISSING | Legal content reviewed by qualified professional. |
| `/cookies` | None | MISSING | MISSING | UNVERIFIED | MISSING | Cookie notice and consent behavior. |

The optional `/blog` and future country pages are not counted in the 19 required routes. The frontend should leave a reusable path for them, but they are not release blockers unless the client moves them into phase 1.

