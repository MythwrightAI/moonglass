# 0022: No chatter at the edge, and a read off by a fraction is no change

## Status

accepted

## Date

2026-12-13

## Context

In ArgoFab the owner said (2026-12-13): "we still get weird jitters for objects that end up near the main composer
area": bubbles and petals that drift up to the field and rest by it, not only on a slide's change
([0019](0019-places-change-smoothly-and-eviction-is-gentle.md), [0020](0020-a-bubble-moved-out-stays-out.md)). Two
causes. At the edge, the lift (or the fall) and the flow were only partly kept from pressing a thing in, by the flow's
ramp, while the eviction pushed out from a little further in: two rules on the same edge, which could take turns.
And the places are read about once a second: a box read a fraction of a pixel off (fonts, a focus shadow, the field
fitting its words, a line appearing beside it) started a morph each time, so whatever rested against it was nudged
once a second.

## Decision

- **One rule in a band round the edge** (`heldOut` in `src/core/evict.ts`): from the eviction's tolerance (0.75 px)
  inside the room a thing keeps to `EVICT.band` (2 px) outside it, what of its motion points in is taken away,
  whatever moves it (the flow, the lift or fall, the wind, the sway); the eviction acts only beyond the band's inner
  edge, with its monotone ease. Both measure the same distance: to where the places will be, less the room kept, its
  outline's reach (the wobble's bound for a bubble) included, so they never disagree.
- **A change of less than a pixel is none** (`DEAD_BAND` in `src/core/regions.ts`): a new read whose every edge and
  corner is within a pixel of where the places are going starts no morph. A slow real move is taken once it comes to a
  pixel, since it is measured against where the places are going, not the last read.
- The flowers the same.

## Reasons

- The owner's report: a thing that trembles by the field draws the eye to where the person is typing.
- One rule where there were two cannot disagree with itself; a pixel is below what is seen to move, above what a page
  is read off by.

## Alternatives considered

- **Reading the places less often.** The nudges would be rarer, not gone, and a real change would be met later.
- **Rounding the boxes to whole pixels.** A box at a half pixel flips between two roundings as it is read again; a band
  against where the places are going does not.

## Consequences

- A thing comes to rest within 2 px of the room kept and stays, sliding along the edge with the flow.
- A place that really moves by less than a pixel is not followed; the room kept (18 px by default) more than covers it.
- `test/chatter.test.ts` rests a bubble and a petal against a box read ±0.4 px off for 20 s each and holds them to no
  chatter and no change of places; `test/resting.mjs` does the same in the browser against the composer for 10 s.

## Where it lives

- `heldOut` and `EVICT.band` in `src/core/evict.ts`; `DEAD_BAND` in `src/core/regions.ts`; their use in
  `src/core/bubbles.ts` and `src/core/flowers.ts`; `place` on the bubbles' and the flowers' probe and `jitterClear` in
  `demo/bubbles/main.tsx`, for the check.
