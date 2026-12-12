# 0002: Panels are HTML; viewports are canvas

## Status

accepted

## Date

2026-12-11

## Context

Restated from ArgoFab's decision 0009 (2026-12-11; ArgoFab was then called carmack-factory), now that moon glass has a repository of its own. An
editor has structured content (forms, controls, lists, tables, menus, trees, settings) and scenes (a viewport, a
timeline or graph of many things). The owner asked (2026-12-11): "for the editor panels (forms/controls/lists/etc) we
should just use html/css/js/ts for that, or some framework? Point being not to make them canvas based", and on the
advice given said: "for now lets just do html i agree with your assessment", with a canvas-drawn design system
possible later ("maybe in the future we tack on our own design system thats canvas based").

## Decision

- Panels, chrome and controls are HTML, CSS and TypeScript.
- Viewports are canvas surfaces hosted in the dock like any panel, behind one surface interface.
- The core has no framework: registries (views, widgets, tools, commands, keymaps, contexts), the dock layout,
  tokens and tiers are plain TypeScript. The first binding is Preact; another is added when a recipe needs it.
- Tiers apply to both: the canvas draws the tier in a viewport; in panels, the tier is set on the root and the
  stylesheet follows it, drawing backdrop blur, large glows and animated gradients at *full* only.

## Reasons

- What the browser gives HTML for nothing (text, input methods, selection, screen readers, keyboard focus, zoom) is
  years of work on a canvas.
- Mythwright's measured lessons (held edges, tabs drawn in one frame, windowed lists) are lessons about HTML.
- Agents write HTML, CSS and TypeScript well.

## Alternatives considered

- **Everything on the canvas.** Text, input methods and accessibility to build again.
- **Everything HTML, the viewport too.** Cannot draw ten thousand moving things at 120 Hz.
- **A framework in the core.** Every user then takes that framework, and changing it means rewriting the core.

## Consequences

- Panels are held to Mythwright's frame rules (one write a frame while dragging) and walked by keyboard alone.
- The stylesheet has a rule per tier.

## Where it lives

- First recorded in `argofab/docs/decisions/0009`; the spec @-topics-1272.
- `src/core/` (no framework), `src/preact/` (the binding), `src/styles/`.
