# 0117: A column's icon from its menu, and a line's icon a button of its own

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client changes an icon where it stands. A table's column menu opens the icon picker under the column's
head, and the head draws the field's icon in place of its kind's mark (`iconpicker.tsx`'s `IconPick`). The Pages tree
gives a writer a page's icon as a button of its own beside its name, which opens the picker under it
(`treeicon.tsx`). The kit's `TableViews` registered the column menu with no room for the app's lines, and `Outline`
drew the app's `icon` inside the line, so a press on it opened the page. The client's `docs/parity.md` lists these as
gaps 123 and 124.

## Decision

- **`TableViews` takes `columnLines(field, head)`**: the app's lines at the top of a column's menu, over a line and
  the kit's own, given the column's head for what a line opens to stand under. The icon a head draws stays the table's
  `headIcon`.
- **`Outline` takes `onIcon(node, button)`**: the line's icon becomes a button of its own, 14 by 20 px and 7 px before
  the name, told with the button for the app to open its picker under it; `i` on a line does the same. `iconChanges`
  says which lines may be changed (the rest draw the icon in the line, as before), and `iconOpen` which one's picker is
  open.

## Reasons

- The picker, its icons and what a choice changes stay the app's (0112); the kit only gives a place to open it from.
- A line's icon pressed neither opens nor carries the line, as Mythwright's: the line's press and drag skip buttons.
- `i` keeps the icon in reach of the keys without a stop of its own in the tree's roving focus (0005).

## Alternatives considered

- **A Choose icon line built into the column menu.** It would make the kit know icons are chosen there; Mythwright's
  menu also has lines of its own an app may want (a file, Shown as).
- **The icon reached by Tab inside a line.** The tree has one stop; a second per line would double the Tab walk.

## Consequences

- An app's column lines are asked each time the menu opens, so they read the app's latest state.
- A line with `onIcon` and no `icon` drawn has no button: the app draws the plain page's icon where it wants one.

## Where it lives

`src/preact/views.tsx`, `src/preact/outline.tsx`, `src/styles/outline.css`; `test/library.mjs`; the demo's Library.
