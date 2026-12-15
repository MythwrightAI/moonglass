# 0163: A sketch canvas

## Status

accepted

## Date

2026-12-14

## Context

ArgoFab's Design your own (argofab-40, the owner, 2026-12-14) lets a person sketch the editor they want before its
interview: a few boxes, words, lines and pictures' places on a blank slate. The kit had a design canvas's marks and
snapping (0107) and the one swatch (0159), but no part a person draws on from nothing (moonglass-120).

## Decision

- **`SketchCanvas`** is a slate of the app's `width` and `height` with a row of tools over it (`SketchBar`): Select,
  Box, Text, Line, Picture, a `Swatch` for the fill and one for the stroke, the grid, undo and redo.
- **What it holds is a list of shapes**, `SketchShape`: `id`, `kind` (`box`, `text`, `line` or `picture`), `x`, `y`,
  `w`, `h` (a line from `x`, `y` to `x + w`, `y + h`), `text`, `fill`, `stroke` and `order` from the back. It is seeded
  by `shapes`, tells `onChange` the list after each change is made whole, and puts a list handed in that it did not give
  in place of what is drawn as a step that can be undone. A wrong list is refused whole in a sentence (`readShapes`).
- **The pointer**: a drag draws (a press puts its kind's size), then the tool goes back to Select with the shape chosen.
  A press chooses, a drag moves, the design canvas's handles resize (`CanvasMarks`), and what moves is brought onto the
  others' and the slate's edges and middles within six pixels with the guides where they met (`snapped`), and onto the
  grid where it shows (`snapSketch`). A text's words are written in place.
- **The keys**, through the kit's keymap (`sketchKeys`, context `sketch`, built-in layer): V, B, T, L and P for the
  tools; with a drawing tool the arrows move a cursor and Enter begins and ends a shape; Tab and Shift+Tab go from shape
  to shape, past the last leaving the slate; the arrows move the shape chosen, Alt with them resizes it, Shift ten
  pixels (or five squares of the grid); Delete or Backspace, `[` and `]`, G for the grid, Ctrl+Z and Ctrl+Shift+Z or
  Ctrl+Y. Keys need the `app`; without it the slate is worked by the pointer alone.
- **Undo is the core's `History`** of whole lists, a colour being picked kept as one step (`History.replace`).
- **A picture is painted, not fetched**: `sketchPicture` paints the list on a canvas (`paintSketch`) and gives a PNG
  as a data address; `control` hands the app it, the list, a seed, undo and redo.
- **Looks**: the slate's ground, the next shape's fill and stroke and the grid's lines are the look's (`--mg-sketch-*`),
  read as hex when the slate is shown; a text's ground starts see-through. Corners square unless `corners` says. Nothing
  in it moves by itself, so there is nothing to calm.

## Reasons

- ArgoFab needs what was drawn as data it can read and send, and a picture of it, with nothing fetched.
- The design canvas's marks and snapping already measure as Mythwright's: one way of carrying, resizing and meeting
  edges in the kit, not two.
- Every command reached by the keys (0005), so a person can sketch without a pointer.

## Alternatives considered

- **The design canvas (`CanvasFrame`) itself.** It is a board of frames and layers for a design library; a sketch is a
  slate and a handful of shapes, and would bring its frames, layers and inspector along.
- **Shapes drawn in a canvas element alone.** Its shapes could not be read by the reader or a check, and the marks and
  the words written in place are the page's.
- **Several shapes chosen at once.** Kept for when it is asked: one shape chosen keeps the keys simple.

## Consequences

- An app keeps the list it is told; the part keeps only its undo.
- A shape's words are wrapped by the page and by the painting alike at spaces; a word longer than a line may break in the
  page where the picture lets it run on.

## Where it lives

`src/core/sketch.ts`, `src/core/sketchkeys.ts`, `src/core/sketchpaint.ts`, `src/core/history.ts` (`replace`),
`src/preact/sketch.tsx`, `src/preact/sketchbar.tsx`, `src/styles/sketch.css`; the demo's Sketch canvas
(`demo/sketchcanvas.tsx`); `test/sketch.test.ts`, `test/sketchcanvas.mjs` with the shot `sketch-canvas`.
