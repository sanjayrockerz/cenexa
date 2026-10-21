# Design System Audit

## Current tokens and implementation

| Area | Evidence | Assessment |
|---|---|---|
| Primary blue | `--cenexa-blue: #246bfe`, `#1743b7`, `#8fb4ff` | PARTIALLY IMPLEMENTED — usable blue scale exists. |
| White/off-white | `#ffffff`, `#fbfdff`, `#f7fbff`, `#f5f4ef`, `#f5f7f7` | PARTIALLY IMPLEMENTED — several near-white surfaces lack a named system. |
| Deep navy | `--cenexa-navy: #102a43` / `bg-ink` | VERIFIED COMPLETE as a token, but usage should be deliberate. |
| Typography | Google-hosted DM Sans, Manrope, DM Mono in `globals.css` | PARTIALLY IMPLEMENTED — font loading is render-blocking external CSS and not self-hosted. |
| Spacing/grid | Tailwind utilities, `max-w-7xl`, ad hoc gaps/padding | PARTIALLY IMPLEMENTED — no documented spacing/grid tokens. |
| Buttons | `Button` in `src/components/ui.tsx` with variant classes | PARTIALLY IMPLEMENTED — no route-aware, loading, disabled, or form states. |
| Focus | `:focus-visible` outline in `globals.css` | VERIFIED COMPLETE in source; keyboard behavior remains unverified. |
| Assets | Inline SVGs only; no public raster/vector asset inventory | MISSING |

## Conflicts and inconsistencies

- Tailwind names `mint`, `violet`, `coral`, and `sun` remain even though the CSS variables redefine “mint” as blue and most surfaces are blue tints. This creates semantic drift and makes future maintenance risky.
- Some components still use generic dark, mint, violet, coral, and gold styling. These do not consistently express a blue-and-white corporate system.
- `src/components/landing.tsx` contains an older, unused composition (`AgencyNav`, `Hero`, `Statement`, `Capabilities`, `Services`, `Process`, `Growth`, `BusinessSoftware`, `Markets`, `SelectedWork`, `Why`, `FinalCta`, `Footer`) while the active page imports separate cinematic/section components. This duplicate system increases audit and change risk.
- Rounded cards, shadows, grids, and monospace labels are repeated inline instead of being consistently represented by shared tokens/primitives.
- There is no documented 12-column desktop / 4-column mobile grid, content-width rule, or corner-radius scale.

## Proposed corrections (recommendations, not client requirements)

1. Establish semantic tokens: brand blue, blue-dark, blue-soft, navy ink, paper, border, muted text, success/error, and one optional dark section.
2. Remove misleading accent names or map them explicitly to approved semantic roles.
3. Create shared route-aware header, footer, CTA, service card, section heading, form field, accordion, and status primitives.
4. Move content to structured TypeScript/data files so the frontend remains easy to update and CMS-ready without silently adding a CMS.
5. Define typography/spacing/radius/shadow scales once and validate 320px, 768px, 1024px, 1440px, and 2560px widths.

