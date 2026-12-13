# 0031: A table's views are data, shared ones drafted

## Status

accepted

## Date

2026-12-13

## Context

The inventory's fifth step (`docs/mythwright-inventory.md`, item 6), its largest leverage: Mythwright's tables (and a
board laid out as a table) have Notion-like views: tabs of views, private or shared, a filter of rules joined by all
or any and nested, sorts, a column to group by into bands, columns hidden and reordered from a column's menu; a change
to a shared view is a person's draft until they save it for everyone. moon glass had the windowed table alone.

## Decision

- **A view is data** (`View`, `src/core/views.ts`): its filter, sorts, group, hidden columns and order, and whether it
  is shared. What it shows (`viewedRows`: filtered, searched, sorted, in bands) is pure, and `viewedSource` makes it a
  table source, so the windowed table draws a view as it draws any source; a change to a cell goes to the source's own
  row, and a band's heading is a row of its own (`bandAt`).
- **A change to a shared view is a draft** (`changed`, `drafted`): kept for the person who made it, with a bar to
  reset it or save it for everyone; a change to one's own view is made to it.
- **`TableViews`** draws the views as tabs (each with its menu: rename, duplicate, share or keep, remove), a search,
  the rules, the sorts and the group as chips (+ Filter adds a rule), the draft bar, and the table, each column's head
  with its menu (`mg.column`: sort, group, filter, move, hide, show every column).
- The windowed table takes a head menu (`headMenu`) and draws a band's heading across a row.

## Reasons

- The inventory's order: every table in the client has views, and the board's table layout too.
- Views as data can be kept, shared and compared by whoever keeps them; the kit draws and the app stores.

## Alternatives considered

- **Filtering and sorting in the source.** The source would have to know views; reading a window of rows and viewing
  them in the kit keeps sources plain. A source of millions of rows will want its own view, and can give one.

## Consequences

- Viewing reads every row of the source once per change of view or of the rows: fine for the thousands a page holds;
  a larger table gives a source that views on its server.
- Row choosing with a bulk bar, paging, the gallery, list and calendar layouts and conditional colour come later.
- `test/views.test.ts` holds the rules; `test/views.mjs` checks the demo's Orders, with a shot.

## Where it lives

- `src/core/views.ts`; `src/preact/views.tsx`, `headMenu` and band rows in `src/preact/table.tsx`; `src/styles/views.css`;
  the demo's Orders.
