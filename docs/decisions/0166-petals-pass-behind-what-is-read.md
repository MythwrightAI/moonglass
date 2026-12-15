# 0166: Petals pass behind what is read

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on ArgoFab's question screen with the flowers backdrop: "some of the flower petals can go through
the back, they kind of jumble on the top of the composer area and makes it look obvious what we're doing. also the
petals are not very impressive." (moonglass-119.) Every petal kept off the content (0012, 0015), so they slid along its
edges and gathered above the composer, and each was a small flat shape at one depth.

## Decision

- **Petals fall at three depths** (`DEPTHS`, `DEPTH_SHARES`): the far ones smaller, slower, fainter and softer. Only the
  near ones (`NEAR_DEPTH` and nearer) keep off what is read, as before; the rest pass behind it, veiled where they cross
  it (`veilOf`: fainter and softer, a little greyer).
- **A near one falls beside the content**: it is born where its fall, carried by the wind, passes the content by, or
  else falls at the middle depth. One that comes close to an edge all the same is turned along it, the shorter way
  round and faster than it fell, the way kept while it is there; nothing presses it in or holds it over the content.
- **Shape and light**: a petal is cupped (its side towards the light lit, the other in shade), deeper at its base and
  paler and thinner at its tip, glowing through where the light is behind it, a faint vein along it, and its edge
  flashing lighter as it turns edge-on; the WebGL2 rung shades it as WebGPU does. Its colours are close tones of the
  palette's (`toneOf`).
- **Whole blossoms are rare** (4% by default) and never born beside another (`BLOSSOMS_APART`).
- **Reduced motion takes them away**: none are drawn, where before they were near still. The tiers, rests and frame
  rates are as they were.

## Reasons

- The owner's words: passing behind does not show the trick, and gathering at an edge does.
- Depth is what makes falling things read as real: size, pace and softness together.
- A petal that moves at all under reduced motion is motion; the bubbles' near stillness reads as a picture, petals do not.

## Alternatives considered

- **Every petal kept off, the flow made stronger.** The stream round the content is denser by its nature, so it still
  gathers at the corners.
- **Petals drawn over the content.** It would be read through a scene; behind and veiled keeps the words first.

## Consequences

- `keepClear` holds only the near petals; a check of "never crossing" holds those, and of the rest that they are veiled
  inside the content.
- `packPetals` hands the painters 20 floats a petal (its softness, veil and depth added).
- A page with opaque content shows nothing of what passes behind it; one with glass shows it dimmed.

## Where it lives

`src/core/flowers.ts` (`isNear`, `veilOf`, `toneOf`, `slideWay`, `petalStrength`, `petalSoftness`), the painters in
`src/backdrop/flowers/`, `test/flowers.test.ts` (the density over 30 s among them), `test/flowers.mjs`, `test/chatter.test.ts`.
