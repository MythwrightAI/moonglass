# 0081: The app's rows under a band, a narrow table as cards, and a row's tools

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client puts a project's team over its agents, under the project's band (gap 54); its plain tables become
cards where their room is narrow, as a side peek narrows them (gap 56); its pipelines page ends each row with icon
buttons and puts a mark before the page's title (gap 59). moon glass's windowed table laid out every row at one height,
so nothing of the app's could stand under a band, and it had no narrow form.

## Decision

- **Room under a row is laid out by arithmetic** (`spaced`, `src/core/windowed.ts`): rows of one height with a list of
  rooms under some of them, the row at a point found by halves. `TableView bandRows` puts the app's lines under a band's
  heading, each line as tall as one drawn measures, the room between and round them read from the style sheet.
- **`TableView cards`**: below a width of the table's own room (its box, not the window), each row is a card of its
  fields, a line each said by its field's name. A line is cut where it is long, so every card is as tall as the one
  measured and the rows are still windowed; a band's heading among cards is a line tall (a room of less than none).
- **`TableView rowTools`**: the app's icon buttons at a row's end, before its menu, named by their tips; one left out of
  a row keeps its room so the others stay in line. `PageHead icon` stands before a big or compact title as in the top row.

## Reasons

- A list of thousands still draws only what is in sight: a room is found by halves, never by measuring every row.
- Cards that wrapped their words would each be of their own height, measured one by one; a line cut keeps the arithmetic.
- The table's own width, not the window's, is what a side peek or a drawer changes.

## Alternatives considered

- **The app's rows as rows of the source.** The source would hold things that are not its rows, and each would be a row
  tall, where a team's line is shorter and holds its own controls.
- **Cards that wrap, measured each.** Every card measured before the list can be laid out; a long list would not window.
- **A container query in the style sheet alone.** The cards' height must be known to the windowing, which reads it.

## Consequences

- `bandRows` asks every band as the table draws: it is for a list in hand, not one read a page at a time.
- A card's long value is cut, not wrapped; the whole value is in the cell's editor and the row's own page.

## Where it lives

- `src/core/windowed.ts` (`spaced`, `windowIn`, `scrollIn`, `followedTall`), `src/preact/table.tsx` (`bandRows`, `cards`,
  `rowTools`), `src/preact/head.tsx` (`icon`), `src/styles/table.css`; `test/rooms.test.ts`, `test/grids.mjs`,
  `test/cards.mjs` (the shot `table-cards`); `demo/inspections.tsx` (the Crew's shifts and tools), `demo/lists.css`.
