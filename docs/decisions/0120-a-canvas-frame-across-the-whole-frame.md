# 0120: A design canvas's frame with its board across the whole frame

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's Design page lays its Library and Site across the whole page under its bar, with no layers column and no
side; only its Canvas has the three columns. The kit's `CanvasFrame` (decision 0108) always kept its three columns, the
side an aside even when empty, so the client folded the two to nothing in its own stylesheet where Library or Site is
shown. Its `docs/parity.md` lists this as gap 129.

## Decision

- **`CanvasFrame` takes `whole`**: the board spans the frame under its bar, and neither the layers nor the side is
  drawn (`data-whole` on the main row). At a phone's width the board fills what the bar leaves rather than 62% of the
  screen.

## Reasons

- The bar, its switch and the board stay one part across the page's three views, so switching keeps the bar still.
- Not drawing the columns, rather than hiding them, leaves nothing to reach by Tab or a screen reader.

## Alternatives considered

- **Leaving out `layers` and `side` to mean the whole frame.** An empty layers column is drawn on purpose today (a
  canvas with nothing on it yet); an absence would change it quietly.
- **The app's stylesheet folding them**, as the client did. It reaches into the kit's classes.

## Consequences

- What `layers` and `side` hold is unmounted while `whole` is on; their state is the app's to keep.

## Where it lives

`src/preact/designframe.tsx`, `src/styles/canvasframe.css`; `test/designwhole.mjs`; the demo's Design library.
