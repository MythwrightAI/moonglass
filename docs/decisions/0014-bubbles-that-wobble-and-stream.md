# 0014: Bubbles that wobble and whose film streams

## Status

accepted

## Date

2026-12-12

## Context

The owner asked (2026-12-12): "can we make the bubbles more bubbly?" Real soap bubbles are not rigid spheres: their
surface rings when touched, their film drains in streaks and thins to black before they pop, and they show the world
twice, once upright and once small and upside down. 0010's bubbles were rigid, and their film was a slow swirl.

## Decision

- **A wobble** (`src/core/wobble.ts`, pure): the surface's two lowest modes, l = 2 (squash and stretch, 1.7 Hz) and
  l = 3 (three lobes, 2.9 Hz), damped oscillators that die in about a second and a half. A bubble is kicked as it is
  born (it swells with a wobble), as another passes within 1.1 of their radii, as one within three radii pops, and a
  little as its course bends; it is squashed up to 2.5% along the way it moves. The outline r(θ) = R·(1 + c₂cos2θ +
  s₂sin2θ + c₃cos3θ + s₃sin3θ) is held within ±8% of R (`SHAPE_BOUND`), and the room kept round the content is kept by
  that bound, so a wobbling bubble never reaches into it.
- **Drawn from the deformed outline on every rung**: WebGPU and WebGL2 measure each point against the radius at its
  angle, so the whole shading follows the shape; the 2D canvas draws a sixteen-point curve.
- **The film streams**: its noise is lower in frequency and wider in range, so bands are long and flowing, with thick
  film near-white and colour where it is thinner; drainage streaks run down from the top (at full on WebGPU; on WebGL2
  one simpler streak noise); late in its life the film thins towards black at the top, in spots on WebGPU.
- **Clearer bodies**: the middle reflects 5% of what the rim does (colour gathers at the rim), the sky is brighter
  above so the upper half shows the bands and the lower is near clear; a faint horizon band, and the window again small
  and upside down low on the right, from the film's far side.
- **Manners**: the wobble is at full only (the full tier's liveliness, with pops and passers); reduced and calm motion
  draw round bubbles.

## Reasons

- The owner's ask, and what a soap bubble does: the wobble and the streaming film are what make one read as a bubble
  rather than a glass ball.

## Alternatives considered

- **A physically solved membrane.** Far beyond a backdrop's budget; two damped modes carry the look.
- **Wobble without a bound.** A kick could reach into the content; a bound held in the shape and in the room kept
  makes the obstacle rule hold for any shape.

## Consequences

- Instances carry sixteen floats (the outline and the life's share beside the place and the film).
- `test/wobble.test.ts` holds the decay, the bound under any kick, a long frame ringing as short ones, the squash, and
  round bubbles on the reduced tier and with calm motion.

## Where it lives

- `src/core/wobble.ts`, `src/core/bubbles.ts` (`wobbles`, `nearKicks`, `shapeOf`, `pack`), the shaders
  (`src/backdrop/bubbles/wgsl.ts`, `glsl.ts`) and `canvas2d.ts`; `test/wobble.test.ts`.
