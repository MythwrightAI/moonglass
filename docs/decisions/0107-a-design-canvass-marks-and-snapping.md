# 0107: A design canvas's marks, and snapping

## Status

accepted

## Date

2026-12-14

## Context

Design is the client's road step 10 (its `docs/parity.md`, *Road to 0.6*, gap 111): Mythwright's Design page keeps its
canvas (inventory 25), and borrows from the kit what any canvas of frames needs. The first of those is snapping:
Mythwright's `snapping.ts` (108 lines, pure, with its cases) brings what is moved or resized onto the edges and middles
of its neighbours within six pixels on the screen, and its editor draws the guides where they met, the room to the
nearest neighbours, a selection's ring, name and handles, and the line where something carried among others lands
(`EditLayer` in `views/designedit.tsx`, styled in `design.css`). `FrameCanvas` (0068) waits on canvas-mix, and will
draw with the same parts.

## Decision

- **Snapping is the kit's core, carried whole**: `snapped`, `gaps` and `placeAmong` as Mythwright wrote them, with its
  four cases, in `core/snapping.ts`. What its editor worked out beside them is pure here too: how near is near at a zoom
  (`snapWithin`), a box resized from a handle and which edges moved (`resizedFrom`), the drop line (`dropLine`), and
  marks moved by their frame's place on the board (`shiftBox`, `shiftGuides`, `shiftGaps`).
- **`CanvasMarks` draws them on the board's plane**, in its pixels, inside whatever the app scales: given the zoom, every
  line, handle and label is one size on the screen, as Mythwright's divide by `--zoom`. It draws what is pointed at,
  what is selected with its name and handles, the guides, the gaps with their sizes and the drop line; the handles alone
  take the pointer, told to the app (`onHandle`); the app's own marks (a text written in place) go in as children.
- **The colours are Mythwright's, as tokens**: `--mg-pick` (#0d99ff) and `--mg-snap` (#f24822), the same in every look,
  as they are in its client.

## Reasons

- The client's Design page swaps its own `snapping.ts` and `EditLayer` for the kit's with no change of behaviour: the
  same functions, the same cases, the same measures.
- `FrameCanvas` and any other canvas of boxes (a layout board, a slide) use the same parts rather than each its own.

## Alternatives considered

- **Snapping inside `FrameCanvas` alone.** It waits on canvas-mix, and the client needs the marks now for its own canvas.
- **Guides drawn on a canvas of their own over the board.** Mythwright draws them as elements on the plane, which pan
  and zoom with the frames for nothing; a second surface would have to follow the plane's every change.

## Consequences

- The client's Design page draws its marks with `CanvasMarks` and snaps with the kit's functions.
- The colours are not the look's accent: a design's marks read the same over any page drawn.

## Where it lives

`src/core/snapping.ts`, `src/preact/canvasmarks.tsx`, `src/styles/canvasmarks.css`; `test/snapping.test.ts`,
`test/design.mjs`; the demo's Design.
