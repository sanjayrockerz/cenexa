---
name: ui-replica-engineer
description: Reconstruct a web interface from screenshots, references, videos, Figma-style descriptions, or existing examples by reverse-engineering its visual system and implementing real responsive components. Use for high-fidelity reference work; do not use for generic feature work without a visual reference.
---

# UI Replica Engineer

Turn visual evidence into a production-quality implementation. Treat the reference as evidence, not as an image asset or a pixel coordinate map.

## Before editing

1. Inspect the repository, entry points, routes, build scripts, existing component system, styling approach, asset conventions, and available UI/animation libraries.
2. Identify the actual framework and preserve its conventions. Do not introduce a new framework or styling system just to match a reference.
3. Inventory the reference: viewport, container widths, grid, section structure, alignment, spacing rhythm, typography, color hierarchy, surfaces, borders, radii, shadows, gradients, and responsive transformations.
4. Identify reusable components and infer interaction clues only where the evidence supports them. Record assumptions when behavior cannot be observed.

## Implementation

- Build semantic, reusable components. Search for an existing equivalent before creating one.
- Establish or extend the project’s tokens for color, type, spacing, radius, elevation, borders, breakpoints, and states; avoid scattered magic values.
- Recreate composition, spacing, typography, proportions, and hierarchy before polishing micro-details.
- Use real DOM, CSS, and project-native components. Never use the screenshot as a background, a canvas dump, a giant absolute-positioned coordinate map, or a fake interaction.
- Make desktop, tablet, and mobile intentional experiences. Components may transform, collapse, reorder, or prioritize content instead of merely shrinking.
- Keep interactions believable and bounded by the evidence. Do not fabricate backend behavior.

## Fidelity loop

Implement a structural pass, compare at the reference viewport, correct the largest composition and spacing differences, then refine type, color, component details, interactions, and responsive behavior. Finish by routing the result through `ui-quality-engineer`.

## Guardrails

Preserve existing business logic and working functionality. Avoid duplicated primitives, arbitrary colors, excessive absolute positioning, unnecessary dependencies, inaccessible controls, and destructive rewrites.
