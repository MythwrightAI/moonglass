# 0063: A calendar's week and day, a row moved by a drag or the keys and asked of the source

## Status

accepted

## Date

2026-12-13

## Context

A view's calendar (decision 0036) showed a month: each day's rows as chips, walked by the keys, a row opened. The
inventory of Mythwright's client (row 6) lists a calendar among a table's layouts, and its rows are often set at a time
of day (a delivery's slot, a meeting, a run). A month has no room for times, and nothing there moved a row.

## Decision

- **A span** is part of the view, as its layout is: `month`, `week` or `day` (`View.span`), chosen by M, W and D in the
  calendar or by a row of choices in its head. ‹ and › go a month, a week or a day.
- **A week or a day** is a column for each day with the hours down it. A row whose date says a time stands at its time,
  an hour long; rows at once stand side by side, each cluster as narrow as its lanes (`lanesOf`). A row with only a day
  stands in the day's strip at the top.
- **A row is moved by a drag** (`src/core/drag.ts`): it lands on the quarter hour under the pointer where it was
  gripped, a ghost showing where, at most one write a frame; dropped in a day's strip it keeps only the day; Esc takes
  the drag back.
- **Or by the keys**: on a row, Alt with ← or → moves it a day, with ↑ or ↓ a quarter hour; the keyboard stays on it.
  The keyboard is on a day or one of its rows: ← and → go a day, ↓ into the day's rows and along them, ↑ back, Enter
  opens a row, Esc goes back to its day; Page Up and Down go a span.
- **A move is asked of the source** through its `change`, the value in the form it was written (`movedValue`: a day
  stays a day, a time keeps its separator and what followed). The source takes it, or refuses it with a sentence,
  said under the calendar.

## Reasons

- A time of day needs room down the page; a week of columns is the form people read times in.
- One drag primitive serves the board, the outline and now the calendar, with the same frame rule and Esc.
- Moving by keys keeps the rule that everything has keys (decision 0005).
- The source answers every change, so a server that refuses (a closed day) is heard the same way a cell's is.

## Alternatives considered

- **Times in the month's chips.** No room to place a row by its time, nor to drop one at a time.
- **Rows dragged anywhere, snapped to the minute.** A quarter hour is what a person means by dragging; finer is noise.
- **An end time for each row.** Kept for later: a row lasts an hour until a view says which column ends it.

## Consequences

- A view of a source without `change` shows the week and day but moves nothing.
- A row's length is an hour for now; rows that last longer overlap on the page as if shorter.

## Where it lives

- `src/core/calendar.ts`, `src/core/views.ts` (`span`); `src/preact/calweek.tsx`, `src/preact/calendar.tsx`,
  `src/preact/views.tsx`, `src/styles/calendar.css`; `test/calendar.test.ts`, `test/calendar.mjs`;
  `demo/deliveries.tsx`.
