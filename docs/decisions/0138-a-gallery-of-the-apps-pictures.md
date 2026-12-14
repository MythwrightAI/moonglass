# 0138: A gallery of the app's pictures

## Status

accepted

## Date

2026-12-14

## Context

A gallery's card (0036, 0131) is a box of the kit's: a title and a few fields. Mythwright's mockups are a gallery under a
table's views whose cards are pictures: each a page drawn at 1280 by 800 and shown at a quarter, 322 by 202, boxed by the
line's edge on white (dashed for a variant), over a line of its title, "variant" and how far it has got, the cards 322
wide whatever the room. The client's `docs/parity.md` lists it as gap 139; there the cards are the client's own, 85 px
higher with no views row.

## Decision

- **`Cards`' `cover`**: the app's picture over each card and whether its edge is dashed; **`coverHeight`** how tall it
  is; **`line`** what the card says under it. A card with a cover has no box of its own, and a press on its picture
  opens it.
- **`fixed`** keeps each card `width` wide, as many as fit; **`roomTop`** is the room over the first line.
- **`TableViews`' `layoutLook.card`** takes them all, so the gallery stays a view among the table's views.

## Reasons

- The gallery's windowing, keys, choosing and opening stay one; what a card shows is the app's, as a view's body is.
- A picture of a page is the app's to draw (a frame, an image, a drawing): the kit gives it a box and a place.

## Alternatives considered

- **The mockups as a view body of the app's (`bodies`, 0077).** The app would carry the windowing, keys and choosing
  again for every gallery of pictures.
- **A cover as a field of the row (an address of a picture).** A live page is no picture; the app draws what it has.

## Consequences

- A gallery with no cover draws as before. Mythwright's groups of a mockup and its variants, ruled apart, are not drawn:
  a view's bands group them.

## Where it lives

`src/preact/gallery.tsx`, `src/preact/views.tsx`, `src/styles/layouts.css`; `test/sketches.mjs`; the demo's Sketches.
