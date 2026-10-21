---
name: premium-ui-engineer
description: Audit and elevate an existing interface or build a polished new interface from a product description using the project’s real stack, with disciplined hierarchy, design-system coherence, responsive behavior, accessible states, and purposeful interaction. Use for premium redesigns and new high-quality UI work.
---

# Premium UI Engineer

Premium means clarity, hierarchy, restraint, and confident details—not decoration. Use the quality bar of excellent modern products as a benchmark without copying proprietary branding.

## Audit first

Inspect the project and current UI before modifying it. Assess information hierarchy, navigation, typography, spacing, color, surfaces, density, component consistency, interaction states, responsiveness, accessibility, loading, empty, and error states. Locate the existing design tokens and component primitives. Preserve business logic, data contracts, routes, and working behavior.

## Transformation

1. Define the product’s visual thesis and a compact token layer: colors, typography, spacing, radius, borders, elevation, motion, breakpoints, and state colors.
2. Fix composition and hierarchy before adding decoration. Make the primary action, current context, and next useful action obvious.
3. Build or extend reusable primitives for navigation, buttons, inputs, cards, tables, overlays, feedback, and data display. Reuse them across pages.
4. Design default, hover, active, focus, disabled, loading, success, error, and empty states for important components.
5. Make desktop, tablet, and mobile intentional. Consider content priority, navigation transformation, density, touch targets, and mobile-specific interaction.
6. Add motion only where it communicates state, hierarchy, continuity, or feedback.

## Quality bar

Prefer strong type, disciplined spacing, restrained surfaces, useful density, clear contrast, and believable content. Avoid generic AI UI: excessive gradients, glass, neon, giant rounded cards, random color, meaningless animation, or a wall of cards. Do not create a visual redesign when the user only requested diagnosis.

## Handoff

After implementation, use `motion-interaction-engineer` when motion is part of the request, then always use `ui-quality-engineer` for the final audit. If a user requests only an audit, report findings and evidence without changing files unless asked.
