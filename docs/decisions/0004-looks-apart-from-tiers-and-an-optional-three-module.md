# 0004: Looks apart from the tiers, and an optional three.js module

## Status

proposed

## Date

2026-12-11

## Context

Motorworks, the first editor built on moon glass in one go (2026-12-11), found two things it had to write again.
`tiers.css` was one look (glass, glows, a drifting gradient) fused with the rule of which effects each tier draws,
so a calm editor could not use the tiers without taking the glow; it wrote the tier rules again. And over a third of
its effort went into a three.js viewport: three's `WebGPURenderer` keeps a frame loop of its own that a paused scene
cannot stop, a bloom pass that draws black once that loop is stopped, warm-up frames after a renderer is made, and no
types for three in the borrowed modules. Its record (`motorworks/README.md`, *moonglass should take this*) asked for
both in the kit. Decision 0001 says the tiers degrade the look on purpose; it does not say the look is one.

## Decision

- **The tiers are a mechanism; a look is a set of tokens.** `styles/tiered.css` says which effects each tier may draw
  (all at full; the panels' colour and the marks at reduced; none at flat) and the components read only its `--mg-*`
  tokens. A look (`styles/looks/glow.css`, `neutral.css`, `calm.css`) sets `--look-*` tokens on its root selector
  (`data-theme`). `styles/tiers.css` stays as the mechanism with the glow look, as it drew before.
- **three.js is an optional module, `src/three/`, with three as a peer the app supplies.** Nothing outside it imports
  three. `threeSurface` makes a tiered `WebGPURenderer` (antialiasing, shadows, pixel ratio and bloom by tier, WebGL2
  where WebGPU is not offered), stops three's own loop and does its per-frame bookkeeping (`loop.ts`), draws only in
  the app's frame scheduler, owes warm-up frames after a renderer is made, and brings picking, labels, a badge and an
  orbit, pan and fly camera. Its types are declared by hand (`three.d.ts`) for the parts used.

## Reasons

- One set of tier rules under several looks is what 0001 asks of a design system, and lets an editor for colour work
  or long days keep the tiers without the glow.
- The three.js lessons cost Motorworks the most and will cost every 3D editor the same; written once, with tests of
  the loop's fix, they are not learned again.
- A module three is a peer of keeps the core free of a large dependency that 2D editors do not need.

## Alternatives considered

- **More override files per look, as Darkroom wrote.** Each look must know every tier rule, and breaks when one
  changes.
- **The three.js surface in carmack-canvas.** carmack-canvas draws its own scene on wgpu and has no three.js; the
  adapter is for apps that choose three, and belongs beside the surface host.

## Consequences

- A component's costly look is a token read in `tiered.css`, never a `[data-tier='full']` rule of its own.
- `src/three` must follow three's private members (`_animation`, `_nodes`) across three's versions; its tests hold
  the fix to a stand-in of them.
- Waits on the owner's word before it is accepted.

## Where it lives

- `src/styles/tiered.css`, `src/styles/looks/`, `src/styles/tiers.css`; `src/three/` and `test/three.test.ts`.
