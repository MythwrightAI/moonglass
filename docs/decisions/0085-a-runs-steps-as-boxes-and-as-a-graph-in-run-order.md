# 0085: A run's steps as a row of boxes and as a graph laid out in the order they ran

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's runs show their steps two ways (items 46 and 48): a row of boxes over a run, each lit by how its step
stands, and a graph beside the steps' list, laid out left to right in the order the steps can run, as a CI service's
run summary shows a workflow. `GraphCanvas` (0035) lays a graph out by forces, which says nothing of order.

## Decision

- **`StepRow`**: a box a step with an arrow between each, its mark lit by its `StepState` (done, failed, running,
  waiting; skipped, cancelled and not run dashed and faint); ← → Home End along it (`stepAlong`), a press or Enter
  choosing a step (`onChoose`), the chosen one marked.
- **`RunGraph`**: the steps' list beside a canvas, a node a step (its mark, name, action and time) with an edge from
  each to what follows. Laid out in layers (`layOutRun`): where the app says what each step `needs`, a step stands one
  column past the furthest it needs; else the run's times decide, a step begun before the column before it had ended
  standing beside it. A step chosen in the list or the graph is chosen in both, and in a row the app keeps beside them.
- **The canvas is a `ZoomArea`**, so it has the keys and gestures every surface has. It fits what is drawn until it
  is moved, never larger than its own size nor smaller than half of it, its start shown where it cannot be whole
  (`fitMost`, `fitLeast`, `fitView`).
- The rules are pure (`src/core/runs.ts`): `layOutRun`, `nodeAt`, `runExtent`, `edgePath`, `stateSaid`, `tookOf`,
  `tookSaid`.

## Reasons

- A run's order is what it is read for: what ran first, what ran beside what, what never ran. Layers say it; forces
  scatter it.
- Nodes are buttons in the page, not shapes on a canvas, so the keys, a screen reader and the kit's tooltips reach them.

## Alternatives considered

- **`GraphCanvas` with its forces held to columns.** Its layout runs in a worker and settles over frames; a run of a
  few dozen steps is laid out at once by arithmetic.
- **An SVG of the whole graph, as Mythwright's client draws it.** Text in SVG cannot be reached by the keys, and fixed
  font sizes in it go round the look's size.

## Consequences

- A run with thousands of steps draws them all; the list is not windowed. Runs that long are not expected.
- `ZoomArea` gained `fitMost`, `fitLeast` and `fitView`; an area without them fits as before.

## Where it lives

- `src/core/runs.ts`, `src/preact/runs.tsx`, `src/styles/runs.css`, `src/nav/zoomarea.ts`; `test/runs.test.ts`,
  `test/runs.mjs` (the shot `run-views`); `demo/run.tsx` (Alt+Shift+R).
