# 0095: A chart's own bar, its zoom kept as a range, and points coloured by a column

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's charts (its chart view, a table laid out as a chart, and its measurements) do more than `Plot` did (0039):
a bar over the panels with the ways to work them, a box zoomed into along either axis, a pan, points chosen by a box,
the zoom as a percentage, the points as CSV, the chart saved as a picture or a drawing, full screen, and a zoom kept as
the range its view opens to. They fill their page, colour their points by a column with a key headed by it, and
scatter along a time. The client's chart view (moonglass-19, charts batch 2) waited on each, and its comparisons on a
table of figures saying "not measured" across a way's columns.

## Decision

- **`Plot` takes `bar`** (with `app` for its keys): its own bar, as Mythwright's, a command and keys for each way of
  working it in the context `plot` (`src/core/plotkeys.ts`). Without `bar` it is as before: a drag zooms the labels.
- **A zoom is a range of each axis**, pure in `src/core/plotzoom.ts`: numbers by a factor round a share of the way,
  labels by whole places, a level said as a percentage; a range the app holds it to is `held`, and Keep range hands a
  zoom to the app as one (`onKeep`). The kit keeps no view: what is kept is the app's.
- **Points chosen by a box are told to the app** (`onChoose`); copying takes those alone.
- **`height: 'fill'`** shares the box's height among the panels, following it; **`colourBy`** heads the key with the
  column's name and colours its values as Mythwright does (the look's eight but its orange, past seven the quiet
  ink); **`xTime`** rules a scatter at whole steps of time and says a point's time in full (`src/core/plottime.ts`).
- **`FigureTable` takes `across`**: what stands in one cell across a whole group of a row, as "not measured".

## Reasons

- The bar, its measures and its keys are Mythwright's, so the client moved onto the kit looks and works as it did.
- Zooming is arithmetic with cases; kept pure it is tested without a browser, as the rest of the kit's core is.
- The app owns what a view keeps; the kit only hands over the range, as every other part answers through the app.

## Alternatives considered

- **A chart part apart from `Plot`.** Two charts drawing the same marks would drift; the bar is an option instead.
- **Mythwright's keys as they are.** Shift and a letter is that letter in the kit's keys (`pressOf`), so Shift+L,
  Shift+P and Shift+S could not be told from L, P and S: they are L (log), I (picture) and D (drawing), rebound by a
  person as any key.
- **Typing a range** (Mythwright's chart range box). Left for later: a level typed and a box cover the zoom asked for.

## Consequences

- A chart with a bar takes about 28 px more over its panels; one without is drawn as before, its shots unchanged.
- The class `mg-plot-bar` is a bar of a bar chart; the bar of tools is `mg-plot-toolbar`.

## Where it lives

`src/core/plotzoom.ts`, `src/core/plottime.ts`, `src/core/plotkeys.ts`, `src/preact/plot.tsx`, `src/preact/plotbar.tsx`,
`src/preact/plotsave.ts`, `src/preact/figures.tsx`, `src/styles/plot.css`; `test/plotzoom.test.ts`; the demo's Trials
(`demo/trials.tsx`) and `test/trials.mjs` with the shot `chart-trials`.
