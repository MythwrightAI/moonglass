# 0032: A graph fed through a source, laid out in the app's frames

## Status

superseded by [0035](0035-a-graph-laid-out-in-a-worker.md)

## Date

2026-12-13

## Context

The inventory's sixth step (`docs/mythwright-inventory.md`, item 8), after the board and a table's views: Mythwright's
graph of a workspace (pages, documents, cards and records, and the links between them) and ArgoFab's plan graph, both
to be one moon glass surface, knowing nothing of either. Mythwright's own lays out with forces in a worker and draws
on a 2D canvas, with labels that avoid each other, neighbours lit, the arrows going to the nearest linked thing and
filters by kind; it holds up at 8,000 things.

## Decision

- **A graph is fed through a `GraphSource`** (`src/core/graph.ts`): its things (an id, a label, a kind), its links, and
  a way to hear them change. The rules are pure, with tests: first places from each id (`placesOf`), so a graph lays
  out the same each time; a step of forces (`layoutStep`: links pull, things push off their neighbours through a grid,
  so 8,000 take under a quarter of a second a step), cooled over `STEPS`; the nearest linked thing the way an arrow
  points (`linkedToward`); what a point is over (`hitAt`); labels placed so none covers another (`labelsPlaced`); and
  what a kind filter and words keep (`kept`).
- **`GraphCanvas`** lays out a few steps a frame in `app.frames` (8 ms of each, `keepGoing` only while steps are left),
  fitting the graph as it settles, then asks for no frame at all. It is a navigable surface (`navigate`): zoom, pan and
  fit by the keys and gestures every surface has; the arrows choose the thing nearest the middle and then go along its
  links (`nudge`), F frames it (`frameSelection`), a click chooses, Esc lets go, Enter or a double click opens it
  (`onOpen`). Pointing at a thing lights it and its neighbours. Its kinds are toggles in its own colour, beside a
  search and a count; things are drawn square (0021).

## Reasons

- Mythwright's migration plan and ArgoFab's plan graph: one surface, drawn from plain data.
- Laid out in the frames, the page keeps answering while it lays out and costs nothing once still (the frame rules).
- The arrows and F as `navigate`'s own nudge and frame: the graph's keys are listed and rebindable like every other.

## Alternatives considered

- **Laying out in a worker**, as Mythwright does. It would add a second way of running code to the kit for something
  a slice of each frame does at the sizes in use; the rules are pure, so a worker can run them later unchanged.
- **A library's force layout.** Nothing is fetched (the repository's rules), and the layout is a hundred lines.
- **SVG or DOM nodes.** Thousands of elements cost far more to lay out and draw than one canvas.

## Consequences

- An app gives a source and, if it likes, a colour for each kind. A step takes about 6 ms for 2,000 things and 32 ms
  for 8,000 (measured in node), so 2,000 lay out in about two seconds and 8,000 in about ten, a step a frame.
- Deferred: the layout in a worker, which would keep the frames smooth past a few thousand things, and the graph in
  3D through `src/three`.
- `test/graph.test.ts` holds the rules; `test/graph.mjs` checks the demo's supply graph by keys and pointer, at rest,
  with a shot.

## Where it lives

- `src/core/graph.ts`; `src/preact/graph.tsx`; `src/styles/graph.css`; `demo/graph.tsx`.
