# 0131: A gallery's cards and a month placed by a moment, as Mythwright's table layouts

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's gallery lays its cards from the page's edge, 96 px tall at least and 220 wide, and chooses a card's title
elsewhere than over them; its calendar is a month placed by any time field (the day each row was made), its name at
15 px, with no span switch (`views/table.tsx`, `table.css`). The kit's `TableViews` (0031, 0036) puts Titled by and
Placed by across its tools, lays cards 54 px tall 12 px in, and places a row only by a date written as words, so a
calendar by a time field placed nothing. The client's `docs/parity.md` lists these as gaps 175 and 176.

## Decision

- **`layoutLook`** on `TableViews`: whether the layout's choices stand in the bar, whether the calendar offers its
  spans, and a gallery card's measures, handed to `Cards`.
- **A moment places a row** on its day where the page is (`dayOf`); a time field is offered for placing.
- **The cards' and the month's type and ground** are variables Mythwright's looks set (as 0130's).

## Reasons

- The views, their keys and their data are the same; only where choices stand and how big things are differ.
- A day is where the reader is: a moment made at 23:30 here belongs to today here, as Mythwright's calendar shows it.

## Alternatives considered

- **The app converting its moments into dates.** Every app with a time field would do it, and its rows' values would
  no longer be what its source holds.
- **Dropping the choices from the bar for everyone.** The kit's own demo and apps without settings of their own use them.

## Consequences

- A row placed by a moment is not moved by a drag: a day says nothing of the time it would keep.

## Where it lives

`src/preact/views.tsx`, `src/preact/gallery.tsx`, `src/core/layouts.ts`, `src/styles/layouts.css`,
`src/styles/looks/mythwright.css`; `test/layouts.test.ts`, `test/notebook.mjs`; the demo's Notebook
(`demo/notebook.tsx`).
