# 0161: A colour chosen where its swatch is, the bar unchanged

## Status

accepted

## Date

2026-12-14

## Context

[0157](0157-a-framed-pages-palette.md) drew `PaletteBar`'s colours as buttons of its own: a press put the colour field
in the row in place of every swatch (its name, the field, Done), the app's tools moving along. [0159](0159-a-colours-transparency-and-the-one-swatch.md)
made `Swatch` the one swatch, opened by a double press, and left the bar its own press.

The owner, 2026-12-14, on ArgoFab's colour bar (moonglass-115): "we should be able to select the color where it is
rather than changing the ui". The same day, on the colour being changed shown underlined in the accent: remove it; the
chosen swatch is marked only by its words lightening, as the kit's quiet buttons are, with no underline, no accent and
no focus ring.

This entry amends 0157's line on `PaletteBar` and 0159's "`PaletteBar` keeps its press"; the rest of both holds.

## Decision

- **Each of the bar's colours is a `Swatch`** with its name in it (`children`: a small square of the colour, the words
  after it, the whole of it the button). A single press opens its picker (`pressOpens`), as do a double press, Enter
  and Space, since a press there has no other job.
- **The picker is a popover under that swatch**: the colour's name and its hex to type in, the field's picker with its
  transparency strip, the palette's colours offered. The colour changes live, Esc puts back what it was and gives the
  keys back to the swatch, and Enter or a press outside keeps it.
- **The bar stays as it is** while a colour is chosen: every swatch and the app's tools where they were. Reset is
  always drawn and offered only once a colour is set, so the tools after it never move as one is first set.
- **The swatch being chosen is marked by its words lightening** to the words' ink, nothing else; a colour set shows in
  its square alone. No line under either, no accent, no ring.

## Reasons

- The owner's word, above: a colour is chosen where it is seen, and the bar does not change shape under the pointer.
- One part for every swatch: the bar's picker is the same as every other's, its keys and transparency included.
- A mark in the accent or a line read as a state the person had to undo; the words lightening is how the kit's quiet
  buttons say the same.

## Alternatives considered

- **The editor row kept, opened in place of the one swatch only.** The swatches after it would still move.
- **A double press, as every other swatch.** The bar's swatches have no single-press job to keep, and one press is
  what the owner pressed.
- **Reset drawn only once something is set.** The app's tools jumped right as the first colour moved.

## Consequences

- `Swatch` takes `pressOpens`, words of its own and the app's `data-` marks; one opened stays open through the second
  press of a double press, and Esc on the swatch itself still closes it.
- `PaletteBar`'s props are as they were; an app using it changes nothing.
- `.mg-colourbar-editing`, `.mg-colourbar-done` and `.mg-colourbar-chip` are gone; the square is `.mg-swatch-chip`.

## Where it lives

`src/preact/swatch.tsx`, `src/preact/framepalette.tsx`, `src/styles/swatch.css`, `src/styles/colourbar.css`; the
demo's Framed colours page (`demo/framedcolours.tsx`, with a tool of its own on the bar); `test/framedcolours.mjs`
with the shot `colour-bar`, the picker open under its swatch.
