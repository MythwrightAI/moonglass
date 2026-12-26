# 0192: FrameCanvas's board: frames as the app's HTML, every change answered, its rules pure

## Status

proposed

## Date

2026-12-17

## Context

`FrameCanvas` is a moon glass part by the owner's word (0068): an endless board of frames drawn as real HTML, panned and
zoomed as every surface, frames chosen, moved and resized with snapping, guides and rulers, every change handed back to
the app. Its GPU layers are 0111's (still proposed; the analyst lets building begin). The card (moonglass-12) is too large
for one hand-back, so it is built in three: the board (this entry), its GPU layers drawn by one device (0111), and the
demo's Design page moved onto it with its layers and inspector.

The kit has the pieces already: snapping and the marks (0107), the design frame, layers and inspector (0108), `navigate`
(0005), and a board of the app's own in the demo's Design that wires them by hand.

## Decision

- **The board's rules are pure** in `src/core/frameboard.ts`: which frames are in sight, which is under a point, what a
  press chooses, frames carried or resized and snapped (`movedBy`, `resizedBy`, over `snapping.ts`), the keys' nudges,
  what is told the app (`changesOf`, only what changed) and a ruler's marks. An app drawing a board of its own takes them.
- **`FrameCanvas` draws it**: each frame is the app's `face`, a page and never a picture, its own controls (fields,
  buttons, links) keeping their presses. `navigate` pans and zooms it; a press chooses a frame (Shift adds or takes away),
  a drag carries what is chosen, the one chosen's handles resize it, snapped within six pixels of the screen with the
  guides and gaps of `CanvasMarks`.
- **It keeps no frame of its own**: what is moved is shown where it was put and told the app, whose answer may come later
  (0028's way): nothing keeps it, a sentence refuses it, when the frames go back to where the app has them and the sentence
  is said under the board in the error ink (0066). A failure refuses too, whatever it carries: a rejection with no
  words is never taken for a yes. What is moved again before the answer goes on from where it is seen, and once the app
  has answered and handed its frames in anew, its place is the truth though it be another. Undo is the app's (0068). A locked frame is chosen but never moved.
- **Only the frames in sight, and 240 screen pixels round them, are drawn**: a board of thousands draws what a window shows.
- **One stop in either direction.** Tab and Shift+Tab leave the stage in one press. Shift+Tab from beyond the
  board lands on the stage. An end mark after the pages lets the browser continue outside the document at its
  edge and lets a dialog keep its own trap. Inside a page, its fields keep their ordinary Tab order.
- **Page order.** Shift+Page Down and Shift+Page Up choose just the next or previous page in the app's array,
  starting at the first or last with no choice and wrapping at either end. They bring even an unmounted page into
  view and keep focus on the stage. Both commands belong to the board context.
- **Spoken guidance.** The stage references a sentence built from the current bindings with `aria-describedby`.
  One polite status gives the name and position of a keyboard choice, for example “Sign up, 3 of 12”. Dragging
  does not announce choices.
- **Other keys.** With nothing chosen the arrows pan and Enter chooses the frame whose
  centre is nearest the centre of the view. With a choice the arrows move it a pixel (Shift, ten) and Enter gives the
  last chosen frame the keyboard at its first control or the frame itself. Esc cancels a drag, returns from a page or
  clears the choice, one step at a time. F frames the choice and 0 the whole board. The app registers the commands and
  lists them under ? (0005).
- **Rulers** along the top and left, round numbers at least 64 screen pixels apart, what is chosen marked along them;
  left out with `rulers={false}`.

## Reasons

- Pure rules are tested as the specification, and the board three apps would each write is
  written once (0068's reason).
- A change answered by the app keeps the part free of any app's model, as a board's (0074) and a table's are.
- One Tab leaves even a board of hundreds of pages with fields of their own. Walking the array reaches every page
  even when two pages share a centre. The table uses bare Page Up and Down, tabs use Alt and the sheet template
  uses Alt+Shift. Shift alone leaves those bindings and screen reader modifier keys free.
- Drawing only what is in sight is the kit's frame rule; the margin keeps a pan from showing frames appearing.

## Alternatives considered

- **The arrows going from frame to frame, as `FrameMap`'s.** On a design board the arrows move what is chosen, as every
  editor's do. The page commands preserve those moves.
- **Each frame a stop of Tab.** Hundreds of stops on a large board, and a frame's own fields among them.
- **The canvas keeping a history.** Undo is the app's by 0068; a second history would disagree with it.
- **A frame drawn smaller than its HTML at a far zoom as a picture.** A frame stays a page (0068); 0111's layers are the
  only pictures.

## Consequences

- The demo’s Design uses `FrameCanvas` with its layers and inspector (`demo/design.tsx`).
- GPU layers in a frame come with 0111, configured as they come into sight from one device, settled by time
  (`src/core/settling.ts`) and, on WebGL2, drawn in pieces (`src/core/pieces.ts`).
- Not yet: choosing by a box dragged on the ground (a drag there pans), frames inside frames, and moving a frame among
  others in an order; each is a card of its own if wanted.

## Where it lives

`src/core/frameboard.ts` (`test/frameboard.test.ts`), `src/preact/framecanvas.tsx`, `src/styles/framecanvas.css`,
the demo's Boards (`demo/boards.tsx`), `test/framecanvas.mjs` with the shot `frame-canvas`, `docs/parts.md`.
