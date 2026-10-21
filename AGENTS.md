# Universal UI Engineering System

When a user requests UI work, classify it before editing and use the smallest specialist workflow:

- Screenshot/reference replica: `skills/ui-replica-engineer` → `skills/ui-quality-engineer`
- Premium redesign: `skills/premium-ui-engineer` → `skills/motion-interaction-engineer` → `skills/ui-quality-engineer`
- Screenshot + premium + animation: replica → premium → motion → quality
- New UI from a description: premium → motion → quality
- Animation-only request: motion → quality
- Final audit: quality only

First inspect the repository’s actual framework, styling system, component library, animation tools, scripts, and existing instructions. Never assume Next.js, React, TypeScript, Tailwind, shadcn, GSAP, or Framer Motion. Preserve working business logic and extend existing design systems carefully. Use `docs/UI-ENGINEERING-SYSTEM.md` for the full portable operating model.

# Existing project guidance

Build toward a Monday.com-quality agency workspace with a calm editorial visual system: ink `#17212b`, mint `#29c7a0`, violet `#7868e6`, coral `#ff756d`, warm paper backgrounds, Manrope display type, and DM Sans UI type. Use mock data until a backend is explicitly requested.

Prefer reusable primitives under `src/components/ui`, shared product pieces under `src/components`, and CSS variables for tokens. Use Framer Motion for local interactions and GSAP/ScrollTrigger only for deliberate pinned scroll choreography. Respect reduced motion, keyboard access, responsive desktop/tablet/mobile behavior, and realistic loading/empty/error states.
