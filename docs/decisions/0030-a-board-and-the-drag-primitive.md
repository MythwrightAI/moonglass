# 0030: A board fed through a source, and one drag primitive

## Status

accepted

## Date

2026-12-13

## Context

The inventory's fourth step (`docs/mythwright-inventory.md`, items 7 and 13), and the first surface of Mythwright's own
migration plan after the composer: its board (columns as statuses, cards with a kind, labels, who has them and what
they wait on; drag between columns; keys; moves refused by the server with a sentence) and ArgoFab's own board, both
to be one moon glass part, knowing nothing of either. Drag and drop was written separately for each thing dragged.

## Decision

- **A board is fed through a `BoardSource`** (`src/core/board.ts`): its columns, the cards of each in order, a move
  asked for (`move(id, column, before)`, answered yes or with a sentence), and a way to hear changes. The board changes
  nothing itself: a move is shown at once and asked; refused, the card goes back and the sentence is said
  (`onRefused`).
- **`Board`** draws the columns, each only the cards in sight (cards a fixed height), its head with its count against
  its limit; the keyboard through the cards (the arrows, Home, End), Enter opening one, Alt and the arrows or `m` and a
  column's letter moving it; the pointer dragging it with a ghost and a drop line, Esc calling it off, written at most
  once a frame. The app draws the card's face, or the board draws kind, title, labels, who has it and what it waits on
  (`waitingOn`); the app gives its own class names (`names`) for its checks and stylesheets.
- **One drag primitive** (`src/core/drag.ts`): when a press becomes a drag (`dragging`), where an item lands among
  others (`dropIndex`) or across lists (`listAt`), an item moved (`moveItem`), and the keys that move one
  (`reorderKey`). The board uses it first; trees and table columns will.

## Reasons

- Mythwright's migration plan and ArgoFab's board: one surface, used by both, drawn from plain data.
- The source answering a move with a sentence keeps the rules where they are (the server's), and the board honest.

## Alternatives considered

- **The board owning its cards.** It would disagree with the server the moment a move is refused or another person
  moves a card.
- **HTML's own drag and drop.** Its ghost and drop effects cannot be drawn alike everywhere, and it has no keys.

## Consequences

- An app gives a source and, if it likes, a face; a column of thousands of cards draws a few at a time.
- `test/board.test.ts` holds the rules; `test/board.mjs` checks the demo's orders by keys and pointer, with a shot.

## Where it lives

- `src/core/board.ts`, `src/core/drag.ts`; `src/preact/board.tsx`; `src/styles/board.css`; `demo/board.tsx`.
