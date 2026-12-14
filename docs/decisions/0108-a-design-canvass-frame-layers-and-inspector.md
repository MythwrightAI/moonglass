# 0108: A design canvas's frame, layers and inspector

## Status

accepted

## Date

2026-12-14

## Context

Road step 10 (the client's gap 111) moves Mythwright's Design page onto the kit while its canvas stays the app's
(inventory 25). After snapping and the marks (0107), the page's frame is what is left to borrow: a bar 44 px tall, the
layers at the left (10 to 14 rem), the board, and at the right Insert as tiles and the inspector (13 to 17 rem), its
fields a 4.6 rem label beside a 26 px box, two side by side where they go together (`designbar.css`, `design.css`,
`views/designlayers.tsx`, `views/designinspector.tsx`, `views/designfields.tsx`). The kit had `Outline` for a tree and
`PropertyView` and `SettingsLines` for details, each drawn to other measures.

## Decision

- **`CanvasFrame`** lays out the bar (title, the app's middle and end) and the three columns, the board the app's, as
  Mythwright's page does, one under another at a phone's width.
- **`LayersTree`** draws frames and nodes from plain values (`LayerNode`), every line a button 28 px tall, a level 10 px
  further in, the chosen pressed; ↑ ↓ Home End go along the lines and Enter chooses, Shift adding. It is its own part,
  not an `Outline` look: Mythwright's layers have no folds, search or columns, and every line is pressed, not opened.
- **`Inspector`** draws parts of fields from plain values (`InspectPart`, `InspectField`): words, a choice, a colour
  with its swatch, a suffix, a choice beside a box, an override marked with its Reset. A box writes as it is left or
  Enter is pressed (Esc puts it back); the app writes it or answers with a sentence, shown under the field with the words
  kept. What a property takes and why it is refused stay the app's.
- **`InsertTiles`** draws what can be put in as tiles at least 62 px wide with a 22 px mark.
- **Mythwright's rems are written as their pixels**: its root is the browser's 16 px where the kit's is 13 px.

## Reasons

- The client's Design page swaps its layers, side and bar for these with the same measures and keys, and keeps its own
  rules of what a style property takes.
- A second canvas of frames (`FrameCanvas`, 0068) stands in the same frame.

## Alternatives considered

- **The layers as an `Outline` with a look of its own.** An outline's folds, search, sections and opening are not the
  layers', and its measures are a side panel's; a look bending all of them would be larger than the part.
- **The inspector as `SettingsLines`.** A settings line opens what it names; an inspector's field is edited in place
  beside its label, two to a row.

## Consequences

- An app gives the inspector its fields as values and answers each change; a refusal is its sentence, never the kit's.
- The override's violet is a token (`--mg-overridden`), Mythwright's in every look, as the marks' colours are (0107).

## Where it lives

`src/core/layers.ts`, `src/preact/designframe.tsx`, `src/preact/inspector.tsx`, `src/styles/canvasframe.css`;
`test/layers.test.ts`, `test/designside.mjs`; the demo's Design.
