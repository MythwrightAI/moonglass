# 0089: A chart's options for another's look, and a table of figures

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client is to look as it did when moon glass draws it. Its Analytics draws views each day as bars with how
many looked as dots over them (66); its chart views fill the page and thin their labels, place a scatter along a time
and hold a row of settings (69); its Measurements draw trends the box's width with no title (81), tables of figures with
a bar beside a time (82), tables whose heads span a value's columns (78), and tiles on the panel's ground (80). `Plot`
(0039) drew at 560 px with a title, a key of buttons, round-number ticks and three labels.

## Decision

- **`Plot` takes options, the usual kept**: `width="fill"`, `head`, `legend="words"`, `ticks="halves"` with `whole`
  and `tickUnit`, `labelsAt`, a series' `draw: 'dot'`, `xSaid`, `tools` and `pad`. Without them it draws as before.
- **A table of figures is a part of its own, `FigureTable`**: read only, every row drawn, numbers at the right, a bar for
  a value's share and heads grouped over their columns. It is not the windowed `TableView`.
- **A stat tile's ground is an option** (`ground="panel"`), its figure's size a token.

## Reasons

- An app matching another's chart needs its look, not a second chart: options keep one `Plot` and its keys, tips and
  zoom.
- A table of a few dozen figures needs none of a windowed table's machinery (keys along cells, editing, views), and its
  grouped heads and bars would be options the big table never uses.

## Alternatives considered

- **A days chart and a trend chart as parts of their own.** Each would be a `Plot` with two or three things different.
- **Grouped heads in `TableView`.** Its heads are laid out by its column widths and drag to resize; a spanning row over
  them is a change to every table for the few that compare.

## Consequences

- `FigureTable` draws every row: a long list of figures belongs in a `TableView`.
- A scatter along a time writes its x evenly from first to last, not at round times.

## Where it lives

- `src/core/plot.ts` (`halvesAxis`, `labelsWritten`), `src/core/figures.ts`, `src/preact/plot.tsx`,
  `src/preact/figures.tsx`, `src/preact/stat.tsx`, `src/styles/plot.css`, `src/styles/figures.css`; `test/plot.test.ts`,
  `test/figures.test.ts`, `test/measures.mjs` (the shot `chart-measures`); `demo/measures.tsx` (Alt+Shift+U).
