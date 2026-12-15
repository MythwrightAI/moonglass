# 0169: A page's blocks in columns

## Status

accepted

## Date

2026-12-15

## Context

mythwright-client's M8 (moonglass-126) asks for a page's blocks in columns, resized by a handle and kept as the app's
data. Mythwright's page lays its layout blocks' columns out side by side 20 px apart, equal, two or three, one over
another where the row is under 560 px (`layoutblocks.css`, `layoutdrawn.ts`); it draws no handle of its own.

## Decision

- **`LayoutColumns`** lays what it is given (two to four children) side by side: 20 px apart, 10 px over and under, each
  column's blocks 8 px apart, as Mythwright's; even unless the app hands `shares` that fit.
- **The handle is the kit's, the shares the app's**: where the app gives `onShares`, a handle stands in each gap. Held
  and dragged by the dock's edge's rules (`held.ts`: widths onto the row at most once a frame, the app told once as it is
  let go, Esc calling it off), or moved by the keys (a separator: the arrows 2%, Shift 8%, Home and End to the least).
  No column is narrower than 15% of the row.
- **Narrow, one over another**: under 560 px of its own width, measured as it changes, the row stands its columns one
  under another, and has no handles.
- The sums are pure (`src/core/pagecolumns.ts`).

## Reasons

- The layout Mythwright's page draws, so M8's pages are drawn by the kit; the handle the card asks for on top, as data.
- The dock's edge already holds a drag to a frame's rhythm; one way of resizing in the kit.

## Alternatives considered

- **Widths in pixels.** A page is read at many widths; shares keep the proportion the person chose.
- **A CSS container query for the narrow row.** The kit measures its own width, as its other parts do, so it works where
  container queries are not set up round it and says `data-stacked` for an app's own styles.

## Consequences

- An app that keeps no shares has Mythwright's even columns.
- A row's handles are reached by Tab, one stop each.

## Where it lives

`src/core/pagecolumns.ts`, `src/preact/pagecolumns.tsx`, `src/styles/pagecolumns.css`, the demo's Page columns;
`test/pagecolumns.test.ts` and `test/pagecolumns.mjs` with the shot `page-columns`.
