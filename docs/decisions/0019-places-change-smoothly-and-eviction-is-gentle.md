# 0019: The places kept clear change smoothly, and a bubble is moved out gently and one way

## Status

superseded by [0033](0033-a-way-out-leads-out-and-a-resting-layer-keeps-clear.md)

## Date

2026-12-12

## Context

In ArgoFab, the owner said (2026-12-12): "if I answer a question and the next panel comes up and it's next to a
bubble, the bubble starts jittering a bunch." [0012](0012-the-flow-goes-round-the-content.md) read the places kept
clear and jumped to each new set: a slide's 560 ms crossfade reports its boxes many times, so the obstacles jumped
frame to frame; a bubble caught inside was set right by up to three pixels at once, or eased along the distance's
gradient, which turned as the place moved round it; and the wobble ([0014](0014-bubbles-that-wobble-and-stream.md)) was
kicked by each jolt of its course. This entry changes how 0012's places change and how a bubble leaves one; the rest of
0012 holds.

## Decision

- **Places morph** (`src/core/regions.ts`): a new set is morphed to over 0.35 s, eased, from wherever the places are
  drawn now, so many quick changes come to one smooth move; a new place grows from its middle, a gone one shrinks into
  it. The flow goes round each place's sweep (the box round where it is drawn and where it will be), one box a place,
  so no bubble is carried into where the content is going, and nothing jolts as the morph ends.
- **Eviction is gentle and monotone** (`src/core/evict.ts`): towards where the places will be, never chasing them; the
  way out chosen once and kept unless it would take the bubble deeper; speeding up and slowing down at no more than
  700 px/s², never beyond 260 px/s, planned to slow to rest at the edge and coasting a pixel or two past it rather than
  stopping dead; within 0.75 px of the edge it is out, so it never trembles there. While on its way out nothing of its
  drift carries it back; inside a place's sweep it follows the flow along the sweep's nearest edge, as it did just
  outside. A bubble whose middle the content covers by more than its radius fades instead; one already going (fading,
  popping) is left where it is.
- **No wobble kicks from places changing or from eviction**: only a natural bend of its course rings a bubble.
- **An app may say its content is animating**: `layer.holdClear(ms)` reads the places once the content has come to
  rest; `watchClear(layer, elements, { settle: ms })` tells the layer only after the boxes have been quiet that long.
- The flowers keep out the same way.

## Reasons

- The owner's report; a bubble that trembles beside content draws the eye to the very place it should leave alone.

## Alternatives considered

- **Reading the places less often.** Content that moved would be crossed until the next read; morphing to every read
  keeps up and stays smooth.
- **A spring towards the outside.** It overshoots and rings, which is the trembling reported; a planned, capped,
  one-way ease does not.

## Consequences

- A place jumps in no frame; a bubble beside a sliding panel moves aside at most at 260 px/s, so a panel faster than
  that may cover part of it for a moment before it is out.
- `test/regions.test.ts` holds the morph, the sweep, eviction's limits, a box reported every frame for 600 ms beside a
  bubble (no reversal, no jolt above 1.6 times eviction's limit, outside at the end), a place appearing over a bubble
  (out one way within about a second) and the hold; `test/backdrop.mjs` slides a panel in beside a bubble in the
  browser.

## Where it lives

- `src/core/regions.ts`, `src/core/evict.ts`; `keepOut`, `holdClear` and the flow inside a sweep in
  `src/core/bubbles.ts` and `src/core/flowers.ts`; `holdClear` in `src/backdrop/layer.ts`; `settle` in
  `src/backdrop/clear.ts`.
