# 0033: A way out leads out, and a resting layer still keeps content clear

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab, on moon glass 0.13.1, ran its browser check in four copies at once. "A question: the bubbles flow round the
content and never cross it" failed in three of the four: a disc 24 to 27 px inside the room kept, for the whole three
seconds sampled, two seconds after the question came. The guess was that the layer had rested (a window left), so
nothing stepped. A copy of that check, run four at once on eight processors with the layer's state and every frame's
discs recorded, showed the layer running at 18 to 26 frames a second throughout. What it showed instead: a bubble of
radius 95, caught when a window was made small, went 600 px sideways at a constant depth of about 120 px. Its way
out, chosen once ([0019](0019-places-change-smoothly-and-eviction-is-gentle.md)), ran along the content's long edge.
0019 kept a way unless it took the bubble deeper, and a way along an edge never does.

The resting layer was a gap of its own all the same. Content that came while the window was left stayed over the
bubbles behind it until the person came back.

## Decision

This entry supersedes 0019, keeping all of it but the rule for keeping a way out.

- **A way out must lead out** (`src/core/evict.ts`): a way kept must gain at least half of each pixel it goes
  (`EVICT.gains`), so it is at most 60° off the way straight out; otherwise the way straight out is chosen again. A way
  that would take the bubble deeper is chosen again, as before. Everything else of 0019, 0025 and 0022 holds: the morph,
  the limits (700 px/s², 260 px/s), the slowing to rest at the edge, the band, and a bubble moved out staying out.
- **A resting layer still keeps content clear** (`src/backdrop/layer.ts`): while it rests because the window was left,
  a change of the places asks the scene whether a thing is now in the room kept (`clearInside`). Only then does it draw
  for 1.5 s, long enough to move the thing out, before resting again. A hold (`holdClear`) does the same for the hold
  and 1.5 s after. A hidden tab still draws nothing; its things are moved out as it comes back.

## Reasons

- The recording: the layer was running, and the kept way was what held the bubble in.
- Content that changes while a person is in another window (an agent's question arriving) is what the person sees
  first on coming back. It should be clear then, not a second later.

## Alternatives considered

- **Evicting at once while resting** (fading what is inside). It would pop bubbles in a picture the person may still
  see beside another window, where a short, gentle move is the same as when the window has the keyboard.
- **Waking the resting layer on every change of the places.** A field whose box changes as its example is typed
  would keep the layer drawing; asking whether anything is inside keeps the rest.
- **Choosing the way afresh every step.** The way would turn as the places morph round the bubble, which is the
  trembling 0019 removed. A way that still leads out is kept.

## Consequences

- In the recorded copies, a large bubble under wide content leaves by the near side in under a second instead of
  crossing the content. Before the change, the copy of ArgoFab's check failed 4 of 24 times at four at once; after
  it, 1 of 40, a bubble 8.7 px in at the first sample and out at the second.
- `test/regions.test.ts`: a way along the edge is chosen again; a resting layer is told whether changed places put a
  bubble in their room. `test/backdrop.mjs`: content over a bubble while the window is left is kept clear, and the
  layer rests again.

## Where it lives

- `src/core/evict.ts`; `clearInside` in `src/core/bubbles.ts` and `src/core/flowers.ts` and their scenes;
  `clearWhileAway` in `src/backdrop/layer.ts`.
