# 0034: Rows are chosen as a person expects, acted on through the app's actions, and fetched a page at a time

## Status

accepted

## Date

2026-12-13

## Context

The inventory names three things Mythwright's client needs of a table that 0.18.0 left out
([0031](0031-a-tables-views.md)). The first is choosing rows and acting on them together: moving cards, archiving
records, setting a field. The second is tables too big to read whole: a journal of events, a table's history. The
third is a fault: a grouped view counted its bands' headings among its row numbers.

## Decision

- **Rows are chosen as in a file list** (`src/core/picking.ts`, pure). A click on a row's number toggles it; Ctrl or
  Cmd and a click toggles any row; Shift and a click picks the range from the last row picked. Shift and the arrows
  stretch the range from the row the keys are on, Shift+Space toggles it, Ctrl+A picks every row and Esc lets them go.
  These are table commands like the others, listed and rebound. A band's heading, a row loading and the New row are
  never picked. A plain click on a cell lets the rows go.
- **The app keeps the rows chosen**: `TableView` takes `picked` and `onPick`, and `TableViews` keeps them, letting them
  go when the view or the search changes.
- **What may be done with rows chosen is registered**: `app.rowActions`, each with its name, the tables it is for and
  whether it fits the rows. `BulkBar` offers them while rows are chosen. An action answers yes, or no with a sentence,
  as a change to a cell does; the answer is said as a toast, and a yes lets the rows go.
- **A big source is read a page at a time** (`src/core/paged.ts`): `pagedSource` asks for each page once, keeps the
  last sixty read and lets the oldest go. A row not yet come is drawn as loading. A page that failed is said in its
  rows and asked for again after two seconds, the table told so it reads again.
- **A table source may say more of its rows**: `bandAt`, `numberAt` (a grouped view numbers rows of data only),
  `loading` and `failed`.

## Reasons

- The inventory and Mythwright's migration plan: its tables choose and act on rows, and its journal is far too big
  to read whole.
- Actions registered keep the table knowing nothing of what a row is; an app's rules stay where they are, as the board's
  do ([0030](0030-a-board-and-the-drag-primitive.md)).

## Alternatives considered

- **A checkbox column of its own.** It takes room from every table. The number cell is already the row's own, and
  shows the box on a row pointed at or chosen.
- **Choosing rows on every plain click.** The bar would come and go with every click on a cell; a plain click moves
  the cell and lets the rows go.
- **Paging with pages and Next.** A person scrolls a table; reading pages as they come into sight keeps the one way
  of moving through it.

## Consequences

- An app registers its actions once and gives `onPick`. A table of a million rows costs what its pages in sight do.
- A table's views read their source whole to filter and sort. A paged source is drawn by `TableView` alone, until
  views are asked of the server.
- Gallery, list and calendar layouts and conditional colour follow as the next minor version, 0.21.0.
- `test/views.test.ts` and `test/picking.test.ts` hold the rules; `test/rows.mjs` checks the Orders and the Ledger,
  with the shot `rows-chosen`.

## Where it lives

- `src/core/picking.ts`, `src/core/paged.ts`, `numberAt` and `sourceAt` in `src/core/views.ts`; `src/preact/bulk.tsx`;
  the picking in `src/preact/table.tsx`; `demo/data.ts` and `demo/main.tsx`.
