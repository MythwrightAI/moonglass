# 0036: A view shows its rows as a table, a gallery, a list or a calendar, coloured by rules

## Status

accepted

## Date

2026-12-13

## Context

[0031](0031-a-tables-views.md) made a table's views data, drawn as a table. Mythwright's client shows the same records
as cards, as a list and on a calendar, and colours rows by what they hold. [0034](0034-rows-chosen-and-rows-fetched.md)
named these as the next minor version. They are what a view is, not separate parts, so they belong to the view's data.

## Decision

- **A view says its layout** (`layout`: `table`, `gallery`, `list` or `calendar`), the field its cards are titled by
  (`title`), the date a calendar places rows by (`date`) and its colours (`colours`). A change to these is a draft of a
  shared view like any other.
- **Colours are rules**: each a filter's rule and one of eight tints. A row takes the colour of the first rule it keeps
  to (`colourOf`), drawn as a bar and a wash on a table's row, a card and a calendar's chip. `viewedSource` gives
  `colourAt`.
- **A gallery and a list** (`Cards`) are lines of known heights: a band's heading or cards side by side, as many as fit
  across (`linesOf`, `columnsIn`); only the lines in sight are drawn (`linesInSight`). The arrows go card to card,
  keeping their place across (`cardStep`); Enter or a double click opens; rows are chosen as in a table.
- **A calendar** (`CalendarView`) is six weeks from Monday (`monthDays`), each day with its rows' chips, three then
  "+N more". The keyboard is on a day: the arrows go a day or a week, Page Up and Down a month (`dayStep`). Enter
  opens a day's one row, or lists its rows to choose from. A table without a date says so.
- `TableViews` offers the layout and its field as pickers beside the search, and + Colour beside + Filter. Opening a row
  tells the app (`onOpen`) with its place in the source.

## Reasons

- Mythwright's client and Notion's model, which the owner asked its client to follow: one set of records seen many
  ways, each a view.
- Lines of known heights keep the gallery as cheap as the table at 2,400 rows or more.

## Alternatives considered

- **Each layout a part of its own, fed its own rows.** The filter, the search, the sorts, the groups, the choosing and
  the drafts would be made again for each; as layouts of a view they share all of it.
- **Colour as a column's own setting.** It cannot say "this row is late"; a rule over any column can.
- **A calendar of weeks that grow to fit every row.** A day of eighty orders would push the month off the screen;
  three chips and a list keep the month whole.

## Consequences

- An app gives the view `layout` and its fields; nothing else changes for it. `onOpen` is the app's.
- The calendar shows a month; a week and a day layout, and dragging a row to another day, are not made.
- `test/layouts.test.ts` holds the rules; `test/layouts.mjs` checks the demo's Cards and Due views by keys and pointer,
  and a colour added, with the shots `layouts-gallery` and `layouts-calendar`.

## Where it lives

- `src/core/layouts.ts`, the view's fields and `colourAt` in `src/core/views.ts`; `src/preact/gallery.tsx`,
  `src/preact/calendar.tsx`, the pickers in `src/preact/views.tsx`; `src/styles/layouts.css`; the tints in
  `src/styles/moonglass.css`.
