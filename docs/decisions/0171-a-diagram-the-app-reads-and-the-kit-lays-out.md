# 0171: A diagram the app reads and the kit lays out

## Status

accepted

## Date

2026-12-15

## Context

mythwright-client's M8 waits on five parts the kit draws (moonglass-126); the fourth is a diagram from its text.
Mythwright's client draws a `mermaid` block with a drawing library loaded on first use (`views/diagram.tsx`), in the
page's colours with eight hues told apart (`diagrams.ts`), fitted to its column or scrolled, opened whole, in full
screen, with its code under it. The kit fetches and installs nothing new, holds no grammar of an app's, and makes no
markup from a string, so the library's SVG is not for it. The card asks that the app parse and the kit lay out and draw.

## Decision

- **`Diagram`** is plain values: things (words, a shape, a hue by its place among the eight) and links (words, dashed),
  down the page or across. The app reads its text into it; the kit reads no diagram language.
- **`layDiagram`** lays it out in layers: links that turn back taken forward for the layering, each thing a layer past
  the furthest linking to it, a link past a layer bending through it, a layer ordered by its neighbours' places sweep by
  sweep and each placed under them where there is room (`spread`). The same diagram and sizes lay out the same.
- **`DiagramView`** draws it as elements in the page's colours, the hues Mythwright's `CATEGORICAL` with dark words on
  them; fitted or scrolled in its column by Mythwright's `diagramWidth`; said by its name and links. Pressed, or by Open,
  it opens whole in a dialog, panned and zoomed by the keys and gestures every surface has (`ZoomArea`); Full screen and
  Code are under it as Mythwright's. One the app could not read, or with a link to nothing, is its code with why under it.

## Reasons

- The parts of Mythwright's diagram the client needs, drawn without a library the kit would have to bring in.
- A layout in the kit serves every app's diagrams alike, whatever text they are written in.

## Alternatives considered

- **Taking an app's SVG.** It would be markup from a string, which the kit never makes (its `markup` test).
- **A graph's force layout (0035).** It settles where it settles; a diagram reads in order, down or across, in layers.

## Consequences

- What mermaid draws beyond things and links (a pie, a gantt, a mind map) is an app's to draw through a fence, or to
  read into things and links where it can.
- Laid out on the page as it is drawn; a diagram of thousands of things would want the graph's worker.

## Where it lives

`src/core/diagram.ts`, `src/preact/diagram.tsx`, `src/styles/diagram.css`, the demo's Diagrams (`demo/diagrams.tsx`);
`test/diagram.test.ts` and `test/diagrams.mjs` with the shot `diagrams`.
