# 0227: A graph's pictures have one size the app says, and the rest may stay lit

## Status

proposed

## Date

2026-12-30

## Context

A box's picture was always 160 by 96 px (0223), small on a page with few boxes, and choosing or pointing at a thing
quieted everything not linked to it, so that on a timeline one lost what came before and after. The timeline project
asked for larger pictures and for the whole to stay readable while one event is open. This stands beside 0222 and 0223.

## Decision

`GraphCanvas pictureSize={{ width, height }}` gives one picture size for the whole graph, whole pixels held to 40 to
320 across and 24 to 240 down, 160 by 96 where not said. `rest="lit"` (the usual is `"quiet"`) keeps things, words,
pictures, lines and the dots on them as with nothing chosen. Both may change while the graph is on the screen.

## Reasons

- **One size for a graph.** Boxes are laid out, covered and fitted by their sizes; one size keeps that as it was. The
  size goes along as a value, so two graphs on a page may differ, and a size of its own for the chosen thing can be
  added later.
- **The limits.** Half of the largest box, 320 by 286, is within the 160 px round the stage in which things are still
  drawn, so nothing of 0224 changes.
- **Pointing goes with choosing.** The painter has one rule for both, and a graph that went quiet only as the pointer
  passed would flicker.
- The chosen thing keeps its strong edge or ring, its lines their stronger ink and its title its weight: what is
  chosen is still seen at once.

## Alternatives considered

- **A size for each box, or one that follows the zoom.** Not asked for, and every rule of which things are boxes would
  have more to go by.
- **A strength the app tunes for the rest.** Two choices are what was asked; a number is one more thing to judge.

## Consequences

- A picture in another proportion than 5 to 3 leaves the box's ground at two sides: the shapes are never stretched or
  cut.
- Still pictures kept are counted by their pixels, as many as 200 usual ones hold, more only where more are in sight.
- A change of size measures and paints anew; the view stays where it is, as when the boxes' letters change. (Where no
  fit has been kept yet, as in a stage too small for the marks, it is fitted again.)

## Where it lives

`src/core/graphboxes.ts` (`pictureSizeOf`, `stillsKept`, `boxSize`), `src/core/graphsight.ts` (`cornersOf`),
`src/preact/graph.tsx`, `graphpaint.ts`, `graphpictures.ts`, `src/three/graph.ts`, `docs/parts.md`;
`test/graphboxes.test.ts`, `test/graphsight.test.ts`, `test/graphpictures.mjs` (run by `test/graphsight.mjs`).
