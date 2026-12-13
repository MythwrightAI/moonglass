# 0025: Eviction goes by the clock, and a bubble moved out stays out

## Status

accepted

## Date

2026-12-13

## Context

[0020](0020-a-bubble-moved-out-stays-out.md) held a long frame to 1/30 s of eviction, so the frame a new question
mounts in was never one leap past the edge. ArgoFab then ran four of its browser checks at once, and in every copy a
bubble sat 28.8 px inside the room kept round a question for the whole three seconds sampled. Under load every frame
is long, and 1/30 s of eviction a frame of 150 ms is a fifth of the clock: reproduced in the model and in the
browser (`test/answered.mjs`, four pages whose every frame is 80 to 150 ms late), such a bubble took 2 to 3 s to come
out where it takes under half a second at speed. The leap 0020 guarded against was the overshoot, which its other
rules (small steps, never past the edge, the way out kept) already prevent.

## Decision

This entry supersedes 0020, keeping all of it but how much of a long frame the eviction takes.

- **Eviction goes by the clock**: a frame's whole time is integrated, up to `EVICT.longest` (a quarter of a second,
  for a tab come back after a while), in steps of 1/120 s, at no more than 700 px/s² and 260 px/s, and never past the
  edge. Frames drawn slowly see a bubble out in the same time as frames drawn quickly.
- **Kept from 0020**: once out, a bubble keeps its way out until it is 6 px clear (`EVICT.settle`), and nothing of its
  drift carries it back along it. Bubbles and petals both.

## Reasons

- ArgoFab's check under load; content must not sit over a bubble for seconds because the machine is busy.
- What made 0020's long-frame cap necessary was the overshoot, and the small steps and the clamp at the edge already
  prevent it: the 0.10.7 sequence still turns no bubble back (`test/answered.mjs`, `test/regions.test.ts`).

## Alternatives considered

- **A larger per-frame budget.** Any budget per frame is too little when frames are long enough; the clock is what a
  person sees.
- **Faster eviction.** It would shorten the time at speed and leave the slowdown under load as it was.

## Consequences

- In a long frame a bubble moves as far as that time allows at its acceleration (3.5 px from rest in 100 ms), never
  past the edge.
- `test/regions.test.ts` holds a bubble 12 to 60 px inside to being out within 1.5 s of the clock under frames of 80
  to 150 ms; `test/answered.mjs` does the same in four browser pages at once (out in 0.6 to 0.8 s here, 1.9 to 3.0 s
  before).

## Where it lives

- `EVICT` and `evictStep` in `src/core/evict.ts`; `keepOut`'s time in `src/core/bubbles.ts` and `src/core/flowers.ts`.
