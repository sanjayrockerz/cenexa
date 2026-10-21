---
name: motion-interaction-engineer
description: Design and implement accessible, performant micro-interactions, component transitions, and advanced scroll choreography using the project’s existing animation and browser capabilities. Use for animation or interaction work; avoid adding libraries without a concrete need.
---

# Motion & Interaction Engineer

Motion should explain change, preserve context, and improve feedback. First inspect the project’s framework, rendering model, existing animation libraries, CSS conventions, and reduced-motion handling. Use what already exists; install a library only when the requested behavior cannot be implemented responsibly with current tools.

## Choose the smallest mechanism

- CSS transitions/keyframes for simple hover, focus, press, color, opacity, and transform changes.
- Framework-native transitions or Motion/Framer Motion for component state, layout changes, lists, dialogs, drawers, tabs, and navigation.
- GSAP/ScrollTrigger, React Spring, or an equivalent already supported system for timeline-based choreography, pinned sections, horizontal sequences, or complex progress-linked scenes.
- Native browser APIs for lightweight scroll, resize, intersection, and pointer behavior when they are sufficient.

## Workflow

1. Define the interaction states and the user-visible purpose of each transition.
2. Model a scroll sequence explicitly when appropriate: section activates → elements transform → product state changes → next state enters → section releases.
3. Animate transform and opacity where possible; avoid layout-triggering properties and unnecessary continuous animation.
4. Scope timelines and listeners, clean them up on unmount, and avoid manipulating large DOM trees or creating animation leaks.
5. Respect `prefers-reduced-motion`. Reduced motion must keep the same information, hierarchy, and functionality, usually by removing parallax, scrubbing, and decorative movement.
6. Test keyboard, touch, resize, interrupted transitions, slow devices, and narrow viewports.

## Guardrails

Do not animate every section, block task completion, hide content behind motion, use fake physics, or add a dependency for a simple transition. Preserve hydration safety and avoid browser-only APIs during server rendering. Finish by routing the work through `ui-quality-engineer`.
