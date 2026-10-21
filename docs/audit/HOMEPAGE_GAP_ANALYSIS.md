# Homepage Gap Analysis

## Evidence

The current rendered homepage is composed by `src/app/page.tsx` → `src/components/landing.tsx` and its imported sections. The first viewport is primarily `CinematicProductExperience`, whose hero is in `src/components/cinematic-product-experience.tsx`.

## Approved-versus-current copy

| Approved client copy | Current source | Status |
|---|---|---|
| “We build the technology and marketing that grow your business.” | “We build digital products that move businesses.” | BROKEN |
| “Websites, custom software, billing systems, AI automation, WhatsApp chatbots and Meta advertising. One team, serving businesses across 11 markets worldwide.” | “Websites, applications, business software, billing systems, and growth experiences — connected into one useful digital system.” | BROKEN |
| “Get a Free Consultation” | “Start a project” / “Let’s talk” | BROKEN |
| “View Our Services” | “Explore our work” | BROKEN |
| 11-market trust line | India · Malaysia · Singapore in hero/header/footer; India is not one of the 11 named client markets | BROKEN |

## Required homepage structure versus current implementation

| Requirement | Current evidence | Status |
|---|---|---|
| Hero with lightweight visual | Animated SVG character and product cards | PARTIALLY IMPLEMENTED — visual exists, copy and CTA are wrong. |
| Trusted-in-countries strip | Three-market labels in multiple sections | PARTIALLY IMPLEMENTED |
| Six service cards with links | Broad product-studio sections and four capability groups | PARTIALLY IMPLEMENTED |
| Why Cenexa five-point section | Generic four-item “capability/context” section exists in dead/unused functions; rendered landing uses imported capabilities instead | MISSING |
| Real counters | No approved counters | BLOCKED BY CLIENT INPUT |
| Industries strip | No industries data/section in rendered composition | MISSING |
| Process preview | `ProcessSection` exists and is rendered | PARTIALLY IMPLEMENTED — presentation is scroll-linked and not the exact five-step client copy. |
| Featured work | Four “demonstrative direction” artifacts, no real client proof | PARTIALLY IMPLEMENTED |
| Testimonials | No testimonial content or slider; the brief marks content as a client placeholder | MISSING |
| Final CTA | Blue CTA exists, but copy/buttons/route are wrong | PARTIALLY IMPLEMENTED |

## Navigation and footer gaps

- Current navigation is two different implementations: a header in `cinematic-product-experience.tsx` and an unused `AgencyNav` in `landing.tsx`.
- Current menu labels are Services, Work, Solutions, Process; the client requires Home, Services dropdown, Industries, Portfolio, About, Contact.
- Current header has no language selector or WhatsApp icon.
- Primary buttons set local React state to open a workspace demo rather than navigating to consultation/contact.
- Footer service labels are not the six client services; all footer links point to `#top`.
- No social destinations, legal links, contact details, floating WhatsApp, back-to-top, or cookie banner are configured.

## Visual and hierarchy observations

- The actual implementation is a blue/off-white product-studio system with dark navy sections, not the supplied screenshot’s stated corporate homepage/content direction.
- The hero strongly prioritizes a large character and scroll-activated product cards; this is a visual storytelling decision, not evidence of the client-approved service proposition.
- The composition contains multiple long pinned sections before conversion, which conflicts with the client’s request to discuss/remove many scrolling effects.
- The blue direction is internally more consistent than the repository instructions’ mint/violet/coral editorial palette, but it still contains green-like semantic class names and leftover accent tokens from an earlier system. The client brief, not the repository’s generic UI guidance, is the authority for the final brand.
