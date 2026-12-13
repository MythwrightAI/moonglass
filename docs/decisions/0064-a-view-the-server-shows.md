# 0064: A view the server shows: its filter, sorts, group and words asked of a paged source

## Status

accepted

## Date

2026-12-13

## Context

A table's views (decision 0031) filter, sort, group and search on the page: `viewedSource` reads every row of its
source and works the view out. A source read a page at a time (decision 0034) holds millions of rows the page never
has, so its views could not be had without loading every row. Mythwright's tables keep their rows in the daemon.

## Decision

- **A paged source may take the view.** `pagedSource({ …, view: { countView, fetchView } })` offers `viewed(view,
  words)`: the view's query (filter, sorts, group, words: `queryOf`) is asked of the server, which answers how many
  entries it comes to (rows and bands) and those of a page, each row with its place in the source and its number.
- **The same shape as a view kept on the page** (`ViewedSource`): a table draws either alike; columns, their order and
  the colours stay the page's.
- **Read a page at a time**, as the source itself is (`pager`): loading until a page comes, said where it could not be
  had. Until the count comes the view is one loading row.
- **`TableViews` asks the source** wherever it offers `viewed`. Such a view is a table: the other layouts draw every row
  they show, which is never had on the page.
- **A change goes to the source** by the row's place there, and the view is read again from the server.

## Reasons

- A view of a million rows costs what a page does: the page asks only for what is in sight.
- One shape for both lets every part a table has (keys, choosing rows, bulk actions, cells edited) work unchanged.
- The query is plain data, said the same way each time (`queryKey`), so a server can keep what it worked out.

## Alternatives considered

- **Loading every row to view it.** A million rows would take the page's memory and its first seconds.
- **A server language of filters of its own.** The view's own rules are already data; the server reads those.
- **Galleries and calendars of a server's view.** They draw every row they show; left for a later part.

## Consequences

- A server that shows views implements the view's rules (`matchesFilter`, `searched`, the sorts and the group) as the
  page does, or the two disagree; the check compares them.
- A view of a server's source offers only the table layout.

## Where it lives

- `src/core/pagedview.ts`, `src/core/paged.ts` (`pager`, `view`), `src/core/views.ts` (`ViewedSource`),
  `src/core/windowed.ts` (`viewed`); `src/preact/views.tsx`; `test/pagedview.test.ts`, `test/serverviews.mjs`;
  `demo/ledgerserver.ts`.
