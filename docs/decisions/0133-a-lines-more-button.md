# 0133: A line's ⋯, and an outline's line menu

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's side panel ends each thing's line in a ⋯ seen only as the line is pointed at or holds the keyboard,
opening the line's menu (`views/grouped.tsx`'s `More`, `rowmenu.tsx`); its design tokens table ends each row in the
same (`.dt-more`). Both are 22 px, in the muted ink, with no tip. The kit's `Outline` has a Pin on each line and no
line menu, and an app's ⋯ in a table was a 28 px ghost button always seen. The client's `docs/parity.md` lists them as
gaps 173 and 166.

## Decision

- **`IconButton look="more"`**: 22 px, the muted ink, round bold dots, no tip, in its line's room but not seen until the
  row or line holding it (a table's row, an outline's line, or what says `data-more-row`) is pointed at or holds the
  keyboard; `skip` leaves it out of Tab's order.
- **`Outline`'s `lineMenu`**: a registered menu each thing's line opens with the line's id as its context, from that ⋯
  at the line's end, by a right press and by Shift+F10 on the line.

## Reasons

- The ⋯ is the kit's icon button with a look: its menu, keys and focus coming back are `IconButton`'s already.
- A line's menu is an app's registered menu (0027), so the outline needs only its name.

## Alternatives considered

- **A new `MoreButton` part.** It would repeat what `IconButton` does with a menu.
- **The ⋯ among the outline's line buttons.** Those lie over the line's end on a ground of their own; Mythwright's ⋯
  stands in the line's room.

## Consequences

- An outline given `lineMenu` keeps 24 px at each thing's line's end for its ⋯.
- Where nothing can point, every ⋯ is seen.

## Where it lives

`src/preact/head.tsx`, `src/preact/outline.tsx`, `src/styles/more.css`, `src/styles/outline.css`; `test/sidelines.mjs`;
the demo's Side lines (`demo/sidelines.tsx`).
