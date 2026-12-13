# 0076: A table's look as options: a grid and a list in columns

## Status

accepted

## Date

2026-12-13

## Context

`TableView` draws one look: a column of row numbers, heads in small capitals, rows of 28 px, a New row at the end. The
client's table page draws a grid (no numbers, heads in the words' case with their kind's icon, the first field bold,
the columns filling the width with + at the end, rows of 34 px, a foot with + New and the count; gap 37), and its agents
a list in columns (no numbers, bands named in capitals with their count apart, the name bold in the link's ink, a dot
the app draws, a menu at each line's end, lines of 36 px with a rule between; gap 41).

## Decision

- **A table's look is options** (`TableLook`): `numbers`, `heads` (`capitals`, `words`), `lead` (`plain`, `bold`,
  `link`), `fill`, `lined`, `ruled`, `rowHeight` and `bands` (`row`, `apart`). `look="grid"` and `look="list"` give
  each its value at once (`TABLE_LOOKS`); one given alone wins over the look's. The usual is `sheet`, unchanged.
- **What the app gives a row**: its own drawing of a cell (`cell`, the kit's words where it gives nothing), a menu at
  each line's end (`rowMenu`, its context said by `rowMenuContext`), the + at the heads' end (`onAddField`), a foot
  (`foot`: + and what adds a row, the New row begun or the app's own, and the count), a band's count in words
  (`bandCount`), a head's icon (`headIcon`), and a faint line under the first field's words (`sub`): rows of two lines,
  each as tall as a row drawn measures, so the rows are still windowed by arithmetic, the heads a line tall over them.
- **A band's parts** (`bandOf`) beside its words (`bandAt`), from a view kept on the page and one the server shows.
- **The link's ink is `--mg-link`**, said by Mythwright's looks, the accent where a look says none.
- `TableViews` passes a look through (`table`).
- **A table's keys stay its own**: a button or a link in a table is pressed as any is, and a table's commands act only
  while the keyboard is inside it.

## Reasons

- The client's tables look as today's with no markup of their own; every other table and shot is as it was.
- Options a look gathers keep the common cases one word and every single choice open.

## Alternatives considered

- **A second table part for lists.** Windowing, keys, editing and picking would be written twice.
- **The app's CSS over the kit's table.** It would reach into the kit's classes, and break as they change.

## Consequences

- With no numbers, rows are chosen by a click with Ctrl or Shift and by the keys, as before; the number's box is gone.
- A foot hides the New row until its + begins it.
- Rows of two lines are a guess until the first is drawn and measured; the rows under it move within that frame.

## Where it lives

- `src/preact/table.tsx` (`TableLook`, `TABLE_LOOKS`), `src/styles/table.css`, `src/core/views.ts` and
  `src/core/pagedview.ts` (`bandOf`), `src/core/cells.ts`; `test/grids.mjs` (the shots `table-grid` and
  `table-list`); `demo/inspections.tsx` (the Inspections, Alt+Shift+I, and the Crew, Alt+Shift+C).
