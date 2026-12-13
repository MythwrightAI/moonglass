# 0068: The design canvas is a moon glass part: `FrameCanvas`, an endless board of frames drawn as HTML

## Status

accepted

## Date

2026-12-13

## Context

The inventory of Mythwright's client (row 25) said the design canvas stays the app's, the kit lending it snapping, a
layers tree and an inspector. A board of frames to pan, zoom, choose, move, resize and snap is wanted by more than one
app: Mythwright's Design page, ArgoFab's editors, whiteboards and storyboards. Asked whether the generic canvas should
move into moon glass, the owner said (2026-12-13): "I think I agree with 1".

## Decision

- **`FrameCanvas` is a moon glass part**: an endless board of frames the app hands in, each drawn as real HTML. A frame
  is a web page, never a drawing of one.
- **Pan and zoom** go through `navigate` and `ZoomArea` (decision 0005), with the keys and gestures every app has.
- **Selection** has handles; frames are moved and resized, snapping to other frames, their edges and their centres,
  with guides and rulers shown as they snap.
- **Undo is the app's**, through its commands; the canvas keeps no history of its own.
- **A layers tree** is an `Outline` (decision 0044) and **an inspector** is made of the props and fields parts (decision
  0028).
- **Every change is handed back** to the app as an answer that may come later and may be refused with a sentence, as a
  board's or a table's are. moon glass knows no file format: Mythwright's tokens, components and copies stay the app's.
- **Who uses it**: Mythwright's Design page, whose new client must look as today's does (today's look is the bar);
  ArgoFab's editors; whiteboards and storyboards.
- The inventory's row 25 is superseded by this entry and links to it.

## Reasons

- The owner's word, and three apps that would each build the same board.
- Frames as real HTML keep what a person designs the thing itself, selectable and accessible, not a picture of it.
- Changes answered by the app keep the canvas free of any app's model, as every other part of the kit is.

## Alternatives considered

- **The canvas stays the app's, the kit lending parts** (the inventory's row 25). Each app would write the same pan,
  zoom, selection and snapping, and each would drift.
- **Frames drawn on a GPU canvas.** Faster at great counts, but a frame would stop being a page: no text selection, no
  forms, no accessibility.

## Consequences

- The part is built after the queued parts (prose, the calendar, a view the server shows, the inbox's late answers, the
  error ink, lazy outline children, then messages, emoji and reactions, and sign-in).
- An app that needs a file format, components or copies keeps them, and hands the canvas frames.

## Where it lives

- To be built: `src/core/canvas.ts` (selection, moves, resizing, snapping, guides, pure), `src/preact/framecanvas.tsx`,
  with its check and shots; `docs/mythwright-inventory.md`, row 25.
