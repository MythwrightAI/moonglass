# 0012: A backdrop's flow goes round the page's content, as obstacles in a curl-noise field

## Status

accepted

## Date

2026-12-12

## Context

[0010](0010-a-backdrop-layer-with-scenes-on-the-ladder.md) faded bubbles to 40% behind a place kept clear. The
owner's screenshots of ArgoFab's front screen showed bubbles drifting over the question, the choices and the field,
and the owner asked (2026-12-12): "can we make it so particles / whatever is being spammed doesn't cross the center
and distract the user from the main content? Don't make it look obvious either; just make it mathematically
determined while still maintaining the characteristics of the animation." Fading was not enough.

This entry replaces 0010's clause on the places kept clear (fade to 40%, judged from screenshots); the rest of 0010
holds as it was written.

## Decision

- **The places kept clear are obstacles in the flow**, after Bridson, Hourihan and Nordenstam, *Curl-Noise for
  Procedural Fluid Flow* (2007), in `src/core/flow.ts`: the stream function ψ (a sum of slow sines) is multiplied by
  a ramp of the distance to the places, ψ' = ramp(d/d₀)·ψ with ramp(r) = 15r/8 − 10r³/8 + 3r⁵/8 held to [0, 1], and the
  flow is its curl. It keeps no divergence, so the swirl keeps its character, and at the edge it runs along it, so
  bubbles glide round the content and never into it. Beyond d₀ (0.3 of the shorter side, at least 60 pixels) it is
  the free flow.
- **The distance** is a signed distance field: exact for a rounded rectangle, a smooth minimum (16 pixels soft) over
  several, so the field has no crease between two places. Its gradient is taken as it is, not made a unit vector,
  since a unit vector of a blended distance is no longer a gradient and its curl would leave divergence.
- **Radius-aware**: a bubble keeps its disc, not its middle, `clearMargin` (18 pixels) outside, so the distance it
  sees is less its radius and the margin; a large near bubble keeps further off.
- **The lift**, which has divergence, is not bent by the ramp: near a place it loses the part that would press it in,
  in the measure the ramp is short of one, and slides along the edge.
- **No bubble is born in the room kept**, nor so near it that it grows into it; one drifting in from an edge starts,
  and starts its way in, outside it.
- **When the places move** (a new slide, a resize, a taller question): a sliver of a disc inside (a step's own error)
  is set right at once, unseen; more eases out along the way out over about a second; a bubble whose middle the content
  now covers fades. With calm motion nothing moves: such a bubble is taken away at once.
- **The places are read** about once a second, and at once when the app says they changed (`layer.clearChanged()`);
  `rectsOf(elements)` makes them from the page's elements with their corners, and `watchClear(layer, elements)` tells
  the layer when one changes size.
- **No fading by default** (`clearAlpha: 1`); an app may still ask for it as well.

## Reasons

- The owner's ask: the content is never crossed, and the animation keeps its character, by the mathematics, not by
  hiding.
- A divergence-free flow round obstacles is the known way to keep particles out of a region without visible pushing:
  no bubble bounces off an invisible wall, and none bunches at the edge.

## Alternatives considered

- **Fading near the content (0010's way).** Still crosses it; the owner said it is not enough.
- **A repulsive force from the content.** Adds divergence: bubbles bunch round the content and bounce, which looks
  like a wall.
- **Removing bubbles that enter.** Pops and vanishings at the content's edge draw the eye to it.

## Consequences

- An app hands its content's boxes over, and says when they move; content that moves without changing size between
  reads is seen up to a second late unless the app says so.
- With a lot of content, fewer places are left for bubbles to be born in: a screen mostly content has fewer bubbles.
- `test/flow.test.ts` holds the field's divergence near the content, the flow along its edge, the free flow beyond the
  reach, thousands of steps with no disc entering the room kept, and content that moves onto bubbles.

## Where it lives

- `src/core/flow.ts` (the field, the distance, the ramp), `src/core/bubbles.ts` (the lift, the births, easing out).
- `src/backdrop/clear.ts` (`rectsOf`, `watchClear`), `clearChanged` in `src/backdrop/layer.ts`.
- `test/flow.test.ts`; `test/backdrop.mjs` checks the content is never crossed on every rung.
