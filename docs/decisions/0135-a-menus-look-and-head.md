# 0135: A menu's look, its marks and its head

## Status

accepted

## Date

2026-12-14

## Context

The kit's menu (0027) is one look: 13 px lines 28 px tall, an 11 px faint heading, a check before the words, no marks.
Mythwright draws three menus otherwise. Its row menu has a 12 px heading in the dim ink, a 22 px mark before each line,
the check at the end and a rule's words at 12 px; its list of who takes part has a name in bold over what they are at
12 px, 49 px a line, the app's letters on each face; its column menu is 252 px wide, 6 px in, its lines 30 px with faint
marks, headed by the column's mark and its name in a box over what it is for. The client's `docs/parity.md` lists
them as gaps 150 and 172.

## Decision

- **`look` on a menu's spec**: `row`, `people` or `column`, drawn by the kit's rules for each (`menulooks.css`); none
  is the kit's own menu, unchanged. A look puts the check at the end; `column` is 252 px wide unless `width` says.
- **`mark` on an item**: a glyph of the kit's before its words; where any item has one every item keeps the room.
- **`initials` on a menu's spec**: a face's letters, as `AvatarStack` takes them.
- **`head` on a menu's spec**: the thing it is opened on, over its items (`MenuHead`): its mark, its name (in a box
  that renames it where `onName` is given, a refusal said under it), what it is for (in a box where `onWords` is given).
  The keys in its boxes are theirs; Shift+Tab from the lines goes up into them, Tab or ↓ back down, Esc closes.
- **`TableViews`' `columnMenu`**: the column menu in the `column` look, headed by the column, its lines marked, opened
  by a press on the head as well as the keys and a right press.
- Each opening of a menu is a list of its own, so one opened again while the last is leaving takes the keyboard.

## Reasons

- The menu's rules (the keys, the place, presence) stay one; only how it is drawn differs, which is a look's.
- The head is not an item: it is never chosen, and apps that narrow an item by its kind are not broken by a new one.
- Marks by name keep the core free of a framework (0002); an app with its own pictures hands their paths to `Glyph`.

## Alternatives considered

- **Mythwright's menus as the kit's own.** Other apps draw menus as the kit does, and their shots would all change.
- **A head as a kind of item.** Every app that reads an item's label after leaving out separators and headings would
  fail to type-check.
- **An app's own menu part.** Its keys, place and presence would be written again by each app.

## Consequences

- A menu with no look draws as before. The kit's glyphs gain marks for a menu (a pencil, a bin, a moon, a sun, sorts
  each way, a sum, a column held, left, right, hidden, grouped), which the icon pickers that list every glyph offer too.

## Where it lives

`src/core/menu.ts`, `src/preact/menu.tsx`, `src/styles/menulooks.css`, `src/preact/views.tsx` (`columnMenu`),
`src/preact/glyphs.tsx`; `test/menulooks.mjs`; the demo's Menus (`demo/menulooks.tsx`).
