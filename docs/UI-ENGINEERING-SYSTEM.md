# Universal UI Engineering System

This repository carries four portable Codex skills for producing reliable, premium web interfaces across frameworks, products, and design languages. They inspect the current project before acting and adapt to its actual architecture.

## Skills

- `ui-replica-engineer` reverse-engineers screenshots, references, videos, or descriptions and builds real responsive components with high visual fidelity.
- `premium-ui-engineer` audits or creates polished interfaces with coherent hierarchy, design tokens, states, responsive behavior, and restrained visual language.
- `motion-interaction-engineer` creates purposeful micro-interactions, component transitions, and advanced scroll choreography using the project’s existing capabilities.
- `ui-quality-engineer` is the final gate for visual, functional, state, responsive, accessibility, runtime, and engineering quality.

## Orchestration

Classify the request first. Then use the smallest specialist chain that covers it:

| Request | Workflow |
| --- | --- |
| Screenshot/reference replica | `ui-replica-engineer` → `ui-quality-engineer` |
| Premium redesign | `premium-ui-engineer` → `motion-interaction-engineer` → `ui-quality-engineer` |
| Screenshot + premium + animation | `ui-replica-engineer` → `premium-ui-engineer` → `motion-interaction-engineer` → `ui-quality-engineer` |
| New UI from a description | `premium-ui-engineer` → `motion-interaction-engineer` → `ui-quality-engineer` |
| Animation-only request | `motion-interaction-engineer` → `ui-quality-engineer` |
| Final audit | `ui-quality-engineer` |

Do not run every skill by default. A quality audit is a handoff gate when implementation changes are requested; it is a standalone reporting skill when the user asks for diagnosis only.

## Shared principles

### Project adaptation

Inspect first: framework, language, package scripts, routes, styling system, component library, tokens, existing animation tools, asset conventions, and checks. Never assume Next.js, React, TypeScript, Tailwind, shadcn, GSAP, or Framer Motion. Preserve existing functionality and extend existing systems carefully.

### Design system

Treat every project as having a design system. Reuse and extend one if present; otherwise create a minimal coherent layer for colors, typography, spacing, radius, elevation, borders, motion, breakpoints, and component states. Search for an existing component before creating a new one. Avoid both duplication and needless micro-abstraction.

### Responsive behavior

Design desktop, tablet, and mobile intentionally. Consider layout transformation, navigation collapse, content priority, density, touch interaction, typography scaling, overflow, sticky behavior, and reduced animation. Mobile is not simply a smaller desktop.

### Motion

Use the project-native mechanism whenever practical. CSS is enough for simple transitions; framework motion is appropriate for component state; timeline systems are appropriate for complex scroll choreography. Animate transform and opacity when possible, scope and clean up effects, and always support `prefers-reduced-motion` without removing information or functionality.

### Accessibility and QA

Use semantic HTML, keyboard access, visible focus, labels, contrast, sensible ARIA, overlay focus management, and accessible states. Verify default/hover/active/focus/disabled/loading/success/error/empty states. Run the project’s real type, lint, test, build, and runtime checks. Fix → rerun → verify; never suppress failures.

## Example prompts

```text
Replicate this screenshot.
```

```text
Make this dashboard premium.
```

```text
Create a cinematic scroll experience.
```

```text
Audit this entire page for UI quality.
```

```text
Build this page from these three references and make it premium.
```

## Portability boundary

The skills and this document contain no product-specific routes, components, business logic, colors, or framework assumptions. Copy the `skills/` directory and orchestration guidance into another repository, then let the first inspection adapt the workflow to that project.
