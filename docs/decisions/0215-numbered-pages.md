# 0215: Optional numbered pages for tables

## Status

proposed

## Date

2026-12-26

## Context

The owner asked for pages as a built-in option. Windowing keeps drawing cheap but gives readers no page number to share.

## Decision

Keep scrolling by default. A view can inherit the table size, specify a row count or turn pages off. Each group
turns independently. Store positions with the place and save only the size with the view. Bind Alt+Shift+Page Up
and Alt+Shift+Page Down in tables, leaving the tab keys of 0005 alone.

## Reasons

Two readers of a shared view can work in different places. A group heading remains with its rows, and the
server can read only the visible span when it supplies group counts.

## Alternatives considered

A single page across groups could hide headings. Using the source's fetch block as the page size would make
an implementation detail a reader preference.

## Consequences

Selection and totals use the full view. A server without group counts keeps grouped views scrolling.
The table still windows each page. The app keeps the reader's usual size.

## Where it lives

`src/core/tablepages.ts`, `src/preact/pager.tsx`, `src/preact/table.tsx`, `src/preact/views.tsx` and
`test/tablepages.mjs` (moonglass-227).
