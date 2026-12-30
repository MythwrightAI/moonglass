# 0224: A very large graph draws and asks for only what is in sight

## Status

proposed

## Date

2026-12-30

## Context

A graph had to be handed every thing at once, went through all of them at each frame it drew, and did not tell the app
what was in sight (moonglass-417). An app with a hundred thousand things could not show them in one graph.

## Decision

- **Every flat graph draws only what is in sight** and 160 px round it, the lines that cross it included.
- **With given places the app is told the view** (`onView`), hands over what is in it, says how large the whole is
  (`GraphSource.extent`) and steers with `whole()` and `show(box)`.
- **A thing may stand for many** (`GraphNode.many`). The app works out which; the kit draws the mark.
- **What comes and goes changes nothing else**: no fade or glide, the view is not moved, boxes that were boxes stay,
  and the chosen thing stays chosen while it is away.
- **The sixty titles of a larger graph are those of things on the stage.**

## Reasons

- Only given places can be handed over in part: a layout by forces needs every thing.
- Which things stand for many is known to the app, which holds them all; the kit would have to be handed them all.
- Which things are boxes is chosen greedily in the source's order, so a thing coming at one edge can change the choice
  all along a row. Measured on 20,000 crowded things, about 25 boxes in the middle of the stage, over 60 steps of a pan:
  160 changes between box and dot without holding, none with it.
- A title's place goes by the titles before it, so which are named must go by what is seen, or a part handed over would
  look unlike the whole.

## Alternatives considered

- **The kit groups what is far off.** It would need every thing, which is what is to be avoided.
- **A source asked for a box** (`nodesIn(box)`). An answer from a server comes later: the source's `listen` says so
  already.
- **Boxes chosen afresh at each answer.** They flicker as one pans.
- **Boxes chosen in an order that does not move**, by place or id. A chain still runs from the edge inwards.

## Consequences

- Which things are boxes, where boxes crowd, goes by how one came there: a fresh view may choose others than a panned
  one. A change of zoom, words or kinds chooses afresh.
- A graph that hands over everything and has more than sixty things with such titles names, zoomed in, those in sight
  where it named the first sixty of all.
- With everything handed over, a whole view of 100,000 things still draws all of them and takes about 0.2 s a frame.
  The app has to hand over less there, with things that stand for many.

## Where it lives

`src/core/graphsight.ts`, `src/core/graphboxes.ts`, `src/preact/graph.tsx`, `src/preact/graphpaint.ts`;
`test/graphsight.test.ts`, `test/graphsight.mjs`; [docs/parts.md](../parts.md).
