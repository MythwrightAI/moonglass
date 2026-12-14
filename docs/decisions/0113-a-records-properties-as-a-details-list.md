# 0113: A record's properties as a details list, and a row's Open in its first cell

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client lists a row's properties in its side peek as one details list (`.topic-details-list`,
`docprops.tsx`): a 96 px column of labels at 12 px beside values as words at 13.5 px, a value a box only while it is
written in, no heading, and the stamps (Created, Created by, Last edited, Last edited by) lines of the same list. A row
is opened from an Open button in its title's cell, shown as the row is pointed at (`.grid-open`). The client drew both
with the kit's `Inspector`, whose sizes agree and whose look does not (a title in capitals, a part's heading, a 4.6 rem
label beside a box always shown), and with a row tool at a row's end. Its `docs/parity.md` lists them as gap 118.

## Decision

- **`Inspector look="details"`** draws the details list from the same parts and fields: no title or headings, the
  parts one after another as one list, the labels a 96 px column (`--mg-inspect-label`), a value a line 22 px tall
  starting 6 px out, its box shown only while it has the keyboard. Every write is the app's, refused in a sentence
  under the value, as the inspector's.
- **A field may be `fixed`**: said as words and never written, for the stamps.
- **A table's `openButton`** puts a button of those words in each row's first cell, shown as the row is pointed at,
  that opens the row as `onOpen` does; the keys open it by Enter as before, so the button takes no Tab stop.

## Reasons

- The fields, their writes and refusals are the inspector's already; only the look differs, so it is a look.
- A value that looks like words reads as a page's details, and the box when written in keeps it a field.

## Alternatives considered

- **A part of its own for details.** A second copy of the inspector's writing, refusals and Esc to keep in step.
- **The Open button as a row tool.** Row tools stand at a row's end; Mythwright's Open stands in its title.

## Consequences

- A value is sized to its words (`field-sizing: content`), as Mythwright's button is; a browser without it draws the
  box across the column.
- Each row's Open is a button the keyboard does not stop at; Enter on a row opens it.

## Where it lives

`src/preact/inspector.tsx`, `src/preact/table.tsx` (`openButton`), `src/styles/details.css`; `test/records.mjs`; the
demo's Records.
