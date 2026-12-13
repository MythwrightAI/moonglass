# 0039: Charts of several series, each told by colour and shape, zoomed and walked by the keys

## Status

accepted

## Date

2026-12-13

## Context

The inventory's seventh step, third part (`docs/mythwright-inventory.md`, item 17). Mythwright's client charts a
table's history and a project's telemetry: scatter and stacked bars, several series with a legend and point shapes, a
log scale, range zoom, a tip near a mark, panels per unit, and eight categorical colours per theme. moon glass had
`Chart` (one series, bars or a line), `Sparkline` and `StatTile`.

## Decision

- **The geometry is pure** (`src/core/plot.ts`): an axis linear from nought (or below it) to a round top in round steps, or
  logarithmic between powers of ten (`axisOf`); bars side by side or stacked (`barsOf`, `stackTops`); a line's path
  with its gaps (`pathOf`); the labels a drag covers (`rangeOf`); the mark nearest the pointer (`nearestMark`); series
  in panels by unit (`panelsOf`); ticks said short (`tickSaid`).
- **`Plot`** draws series as lines, bars, stacked bars or a scatter, in SVG. Each series takes one of the look's eight
  categorical colours (`--mg-cat-1` to `--mg-cat-8`, set by each look) and one of four shapes, so no two are told
  apart by colour alone. Its legend entries turn series off and on. The pointer near a mark shows a tip; a drag across
  zooms to a stretch and Reset (or a double click) goes back. The arrows walk the labels when the chart has the
  keyboard, the values said in a line under it (Home, End, Esc). Series of different units stand in panels of their
  own, sharing the labels.
- `Chart`, `Sparkline` and `StatTile` stay as they are, for one series.

## Reasons

- The inventory and Mythwright's client; SVG is cheap at the sizes charts have, and reads to a screen reader.
- Shape with colour, and a line saying the values, so a chart is read without telling colours apart or a pointer.

## Alternatives considered

- **A chart library.** Nothing is fetched, and the geometry is small.
- **Canvas.** Cheaper at tens of thousands of marks; charts here have hundreds, and SVG is styled by the look.
- **One axis for every unit, a second on the right.** Two scales on one plot mislead; panels per unit share the labels
  without sharing a scale.

## Consequences

- An app gives labels and series (and points for a scatter); colours follow the look.
- `test/plot.test.ts` holds the geometry; `test/charts.mjs` checks the demo's Charts, with the shot `charts`.

## Where it lives

- `src/core/plot.ts`; `src/preact/plot.tsx`; `src/styles/plot.css` and the categorical colours in each look;
  `demo/charts.tsx`.
