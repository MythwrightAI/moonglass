# 0020: A bubble moved out stays out, and a long frame is not one leap

## Status

superseded by [0025](0025-eviction-goes-by-the-clock.md)

## Date

2026-12-13

## Context

ArgoFab's jitter check still failed about one run in three on 0.10.5 and 0.10.6. Its interview answers a question,
holds the places for 1.5 s (`holdClear`), and watches them with `watchClear` `{ settle: 120 }`; the next question's box
then appears just inside the room a bubble keeps. Reproduced in moonglass (`test/answered.mjs`, 2 of 48 copies on
0.10.6; `test/regions.test.ts`, the same sequence played on the model), the step is this: the places are read as the
hold ends, in the frame the new question mounts in, which is long (80 to 100 ms). [0019](0019-places-change-smoothly-and-eviction-is-gentle.md)'s
eviction took that whole frame in one step at the speed it planned for, so a bubble 1 to 4 px inside was carried 3 to
6 px in one frame, 2 to 3 px past the edge. Out, it was let go; its drift (the lift, at the edge only partly taken
away) carried it back in, and it was moved out again: two turns. The read itself is morphed as 0019 says, and a
`settle` read after the hold's is morphed from where the first had got to; neither is the step.

## Decision

This entry changes how a bubble leaves a place; the rest of 0019 holds.

- **A long frame is not caught up** (`EVICT.longest`, a thirtieth of a second): the eviction is integrated over at
  most that, in steps of 1/120 s, and never steps past the edge, so it arrives at the edge and coasts at most a little.
- **A bubble moved out keeps its way out until it is settled clear** (`EVICT.settle`, 6 px): out and at rest, its escape
  is kept, and nothing of its drift goes back along it, as while it was on its way; it is let go once it is 6 px clear
  or the places go. A bubble at the edge slides along it with the flow and cannot drift back in to be moved out again.
- The flowers keep out the same way.

## Reasons

- ArgoFab's check, and the owner's report behind 0019: a bubble that turns back beside new content draws the eye.
- The step was named by playing ArgoFab's sequence in many copies, in the browser and on the model, before and after.

## Alternatives considered

- **Letting the eviction take the whole long frame.** It is true to the time that passed, but a long frame then shows
  a leap, and the overshoot is what the drift came back across.
- **Removing the lift's inward part entirely near a place.** It would stop the drift back, but also every bubble's
  gentle settling against content it was never moved out of; keeping the escape touches only those moved out.

## Consequences

- After a long frame a bubble inside is moved out a little later (the time beyond 1/30 s is not caught up).
- A bubble moved out rests against the edge, sliding along it, until the flow takes it 6 px clear.
- `test/regions.test.ts` plays the sequence 576 ways (a hold, the box just inside, a 100 ms frame) and holds no turn back
  more than once; `test/answered.mjs` plays it in the browser in many copies at once.

## Where it lives

- `src/core/evict.ts`; `keepOut` in `src/core/bubbles.ts` and `src/core/flowers.ts`; `answerPanel` in
  `demo/bubbles/main.tsx`, for the check.
