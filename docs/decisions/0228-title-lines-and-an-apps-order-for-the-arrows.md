# 0228: A box's title may take several lines, and an app may give the arrows its own order

## Status

accepted

## Date

2026-12-30

## Context

A box's title was one line, at most 200 px wide, cut with three dots, and the arrows went only along links: where none
led that way, nothing happened. The timeline project asked to show its titles whole and to be read by the keys in the
order of time. This stands beside 0222, 0224 and 0227.

## Decision

`GraphCanvas titleLines={1 | 2 | 3}` (1 where not said) is one number for the whole graph. A title is broken at spaces,
only what does not fit the last line is cut, and each line more makes its box 17 px taller.

`GraphCanvas next={(from, key) => id | null | undefined}` is asked at each plain arrow with a thing chosen. An id is
chosen and the view goes to it where it is not whole in sight; null does nothing; undefined goes along the links.

## Reasons

- **A most, not a size for each thing.** Short titles keep their boxes as they were.
- **Three lines at most.** With the largest picture a box is 320 px tall, half of which is the 160 px round the stage
  in which things are still drawn, so nothing of 0224 changes.
- **Asked at the key.** The kit knows nothing of the app's order (of time, or any other), keeps no copy of it, and asks
  nothing while drawing. Three answers let an app keep the links for some arrows.
- **The view follows an app's arrow**, since the next thing may be far off, as with a thing the app chooses. Along links
  it moves as little as before.
- **An id that is not shown does nothing**: falling back to the links would take the reader somewhere the app did not say.

## Alternatives considered

- **A list of ids in order.** It says only one way, one for two of the four arrows, and has to be kept up to date.
- **Titles that wrap as far as they need.** A box's height would have no most, and the fit and the margin go by one.

## Consequences

- In a graph handed over in part, an app whose next thing is not there chooses it, shows it and answers null.
- Shift and an arrow, three dimensions' view, dots' titles and squares are as they were. In three dimensions the app's
  order chooses, and the view does not move to it, as with any thing chosen there.

## Where it lives

`src/core/graphboxes.ts` (`titleLinesOf`, `boxSize`), `src/core/graph.ts` (`arrowToward`), `src/core/graphsight.ts`
(`cornersOf`), `src/preact/graph.tsx`, `graphpaint.ts`, `graphdeepstage.ts` (the stage in three dimensions, moved
there as it was), `docs/parts.md`; `test/graphboxes.test.ts`, `test/graph.test.ts`, `test/graphsight.test.ts`,
`test/graphtitles.mjs`.
