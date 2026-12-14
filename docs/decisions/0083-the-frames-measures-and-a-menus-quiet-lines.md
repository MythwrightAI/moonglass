# 0083: The frame's measures as tokens, a thin edge between panels, and a menu's quiet lines

## Status

accepted

## Date

2026-12-13

## Context

Side by side with Mythwright's client (gap 61), every page's column started 17 px further right and ended 9 px short:
moon glass's rail is 52 px wide where the client's is 44, and the dock's edge between two panels takes 8 px of room
where the client's panels meet. Its Follow menu has a quiet heading and items with a faint line under them, and a page
head's quiet words stand on an 18 px line (gap 62).

## Decision

- **`rail-width`, `dock-edge`, `dock-grab` and `dock-padding` are tokens**, each default as before (52, 8, 8, 8).
- **An edge between panels is grabbed over `dock-grab`** whatever room it takes: the part wider than its room lies over
  the panels beside it (`::before`), taking no room, so an edge of 0 or 1 px is still easy to take hold of.
- **A menu takes a quiet heading** (`{ kind: 'heading', label }`), never chosen or typed to, and **an item a `hint`**, a
  faint line of words under its label.
- **`page-quiet-line`**: the line a page head's quiet words stand on, 0 their own height as before.

## Reasons

- The frame's room is what every page is measured against; tokens let an app match another's to the pixel.
- A grab area that takes no room keeps a thin edge usable by the pointer without moving anything.

## Alternatives considered

- **A thinner edge alone.** One pixel is too narrow to take hold of.
- **A menu's heading as a disabled item.** It would be said as an item that cannot be chosen, and walked past by the keys
  as one.

## Consequences

- An edge's grab area lies over the panels' own edges by a few pixels; a control at a panel's very edge is reached a few
  pixels further in.

## Where it lives

- `src/core/tokens.ts`, `src/styles/moonglass.css` (`.mg-edge`), `src/styles/parts.css` (`.mg-rail`), `src/core/menu.ts`
  and `src/preact/menu.tsx` (`heading`, `hint`), `src/styles/menu.css`, `src/styles/head.css`; `test/menu.test.ts`,
  `test/frame.mjs`, `test/board.mjs` (the Lanes' column menu), `test/heads.mjs`.
