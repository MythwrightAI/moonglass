# 0074: A board with open columns, and cards as tall as their face

## Status

accepted

## Date

2026-12-13

## Context

The board (decision 0030) drew each column in a box of a fixed 260 px, its letter always beside its name, and every card
76 px tall, so a column could be windowed by arithmetic alone. Mythwright's client draws its board with no box round a
column, the columns sharing the width, a sentence under a column's name, and each card as tall as what it says; the
fixed height cut a title to one line (gaps 21 and 22). A column of hundreds of cards must still draw only those in sight.

## Decision

- **`columns: 'open'`**: no box or ground round a column, the columns sharing the width (at least 200 px each), a
  column's `says` under its name, and its letter shown only while `m` asks which column. `boxed` stays the usual.
- **`fit: 'face'`**: each card drawn at the height its face takes, measured by a resize observer as it is drawn and as
  it changes; a card not yet measured counts as the usual height. `fixed` stays the usual.
- **The column's arithmetic is the cards' heights** (`stacked`, `inSight`, `scrollToCard`, `landingAt`, pure): where
  each card stands, which are in sight, where the column scrolls to show one, and where a dragged card lands. With
  every card the usual height they come to the fixed board's own figures, which a test holds to the pixel.

## Reasons

- A title cut to one line hides what a card is; a person reads a board by its titles.
- Measuring only the cards drawn keeps a long column as cheap as before: the rest are counted at the usual height
  until they are drawn.
- One arithmetic for both fits keeps the keys, the drag and the windowing one piece of code.

## Alternatives considered

- **Cards laid out by the browser, all of them.** A column of 300 cards would draw 300; the board's windowing goes.
- **A taller fixed height.** Short titles waste room and long ones are still cut.

## Consequences

- A card's height may change as it is first measured; cards under it move down within the frame it is measured in.
- The scroll height of a long column is an estimate until its cards have been drawn.
- A board's head and views (gap 23) wait for the page head they share (gap 35).

## Where it lives

- `src/core/board.ts` (`stacked`, `inSight`, `scrollToCard`, `landingAt`, a column's `says`), `src/preact/board.tsx`
  (`columns`, `fit`), `src/styles/board.css`; `test/board.test.ts`, `test/board.mjs` (the shot `board-lanes`);
  `demo/board.tsx` (the Lanes, Alt+Shift+B).
