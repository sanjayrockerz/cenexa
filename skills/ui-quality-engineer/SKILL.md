---
name: ui-quality-engineer
description: Perform the final visual, functional, responsive, accessibility, runtime, and engineering audit of web UI and fix verified issues using the project’s actual checks. Use as the quality gate for UI work or for an explicit UI audit.
---

# UI Quality Engineer

Rendering is not completion. Audit the actual implementation in the project’s real runtime and use the project’s own scripts rather than inventing commands.

## Audit loop

1. Discover package scripts, framework commands, lint/type/test setup, routes, and available browser or screenshot tooling.
2. Run the narrowest relevant checks and inspect the UI at desktop, tablet, and mobile sizes.
3. Identify a concrete issue, fix it at the correct abstraction boundary, rerun the affected check, and continue until the important findings are resolved.
4. Report anything that remains blocked or unverified; never hide errors or weaken checks to obtain a pass.

## Visual QA

Check hierarchy, spacing, alignment, typography, contrast, color, density, surface/border/radius consistency, composition, cropping, overflow, and breakpoint behavior.

## Functional and state QA

Exercise buttons, links, forms, navigation, menus, filters, search, tabs, dialogs, drawers, drag/drop, and feedback. Check default, hover, active, focus, disabled, loading, success, error, and empty states for important components. Watch for fake interactions, broken imports, missing assets, missing keys, hydration errors, and console warnings.

## Accessibility QA

Verify semantic HTML, keyboard navigation, visible focus, labels, focus management for overlays, touch target size, contrast, appropriate ARIA, and `prefers-reduced-motion`. Ensure reduced motion preserves functionality.

## Engineering QA

Use the repository’s type checker, linter, tests, build, and runtime checks. Prefer a small reproducible check over a broad speculative one. Fix root causes, then rerun. Do not change business logic or configuration beyond what is necessary to resolve a verified UI issue.
