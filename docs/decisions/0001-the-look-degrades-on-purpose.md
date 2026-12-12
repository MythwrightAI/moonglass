# 0001: moon glass degrades the look on purpose; the canvas falls back between technologies

## Status

superseded by [0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md)

## Date

2026-12-11

## Context

Restated from ArgoFab's decision 0008 (2026-12-11; ArgoFab was then called carmack-factory), where moon glass was first named, now that moon glass
has a repository of its own (ArgoFab's 0010). Editors made with ArgoFab are to feel rich and smooth
while costing little power, and two things degrade when a machine cannot give the best: the graphics technology
(WebGPU, then WebGL2, then Canvas 2D) and the look drawn with it (blur, glow, particles, depth). The owner said
(2026-12-11): "Yes lets just use moon glass then. that will be the working name of the engine that handles the
degraded performance and things of that nature."

## Decision

moon glass (a working name) is a design system and the engine of graceful degradation: tokens, a component kit, and
**visual tiers** each component declares: *full* (blur, glow, particles, depth, where the GPU has headroom),
*reduced* (the same layout with lighter effects, on WebGL2 or a low battery) and *flat* (no heavy effect, on Canvas
2D or where the system asks for reduced motion). moon glass picks the tier from what the canvas reports: the path it
got, the frame time's headroom, the power state, reduced motion. The canvas (carmack-canvas), not moon glass, falls
back between graphics technologies; moon glass never talks to WebGPU or WebGL itself.

## Reasons

- One fallback ladder, not two: carmack-canvas already holds the technology ladder.
- The look degrades by design, not by accident: each tier is chosen and drawn on purpose.
- Each tier can be held to a frame budget and an idle cost.

## Alternatives considered

- **The design system also falls back between technologies.** Two ladders to keep in step, and components that know
  which graphics API they are on.
- **No tiers: draw the full look and let slow machines drop frames.** Fails on the machines that most need it.

## Consequences

- Each component lists its three tiers and has a check that forces each.
- The canvas must report its path, its headroom and the power state.
- The public name is chosen later.

## Where it lives

- First recorded in `argofab/docs/decisions/0008`; the spec, factory page @-topics-1272, *Settled*.
- `src/core/tiers.ts` (the choice), `src/styles/tiers.css` (the looks per tier).
