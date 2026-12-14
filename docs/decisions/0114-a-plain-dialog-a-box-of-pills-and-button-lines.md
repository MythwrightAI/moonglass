# 0114: A plain dialog, a box of pills put in order, and lines that open what they name

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client arranges a board's columns in one of its small dialogs (`dialogs.css`'s `.modal`): 420 px wide, 22
px in, its title over its words with no bar at its head and no close button, its buttons the last of its parts. The
columns are a box of pills (`select.tsx` with `many makes ordered`): the chosen in order as tags with a ×, typed into to
add one, and under it while it has the keyboard the options, each with a grip to drag it. System's Version lists its
releases as quiet buttons 28.8 px tall (`about.css`'s `.version-line`). The client's `docs/parity.md` lists all three
as gap 119; the kit's small `Dialog` was 400 px with a head bar, its `OptionsList` a row per option with Rename and
Remove, and its buttons 28 px whatever their words.

## Decision

- **`Dialog look="plain"`**: no head bar or close button, the title (its `label`) at the top of its body, 22 px in and
  14 px between its parts, the footer the last of them; 420 px unless `width` says. Esc and the scrim close it as any.
- **`PillBox` is a part of its own**: what is chosen as tags in their order, each with its ×; typing narrows the options
  and, with `makes`, offers to make a word that is none; with `ordered`, an option is moved by its grip or by Alt and an
  arrow. The options and which are chosen are plain values in `src/core/pillbox.ts`; every change is the app's, refused
  in a sentence under the box and put back.
- **A line that opens what it names is a kit button with `mg-button-line`**, in a list of `mg-button-lines`: as wide as
  its list, 4 by 8 px in, at least 28 px tall and as tall as its words.

## Reasons

- Mythwright's other small dialogs (a council, a field, an invitation) are drawn the same; one look serves them all.
- The pill box keeps one let go as an option, to be chosen again, as Mythwright's does; `TagBox` drops it and has no
  order, and `OptionsList` edits options rather than choosing among them.

## Alternatives considered

- **`TagBox` with an order.** Its tags and offers are drawn and kept differently, and the forms that use it would move.
- **`OptionsList` in the dialog.** It is a choice's options with their colours and meanings, not a list put in order.
- **A part for the release lines.** A list of buttons needs only their look.

## Consequences

- The options lie over what is under the box, on the page's body, as wide as the box; the dialog keeps Esc for them
  while they are open.
- A plain dialog takes no sections.

## Where it lives

`src/preact/dialog.tsx`, `src/styles/dialog.css`; `src/core/pillbox.ts`, `src/preact/pillbox.tsx`,
`src/styles/pillbox.css` (with the button lines); `test/pillbox.test.ts`, `test/columns.mjs`; the demo's Columns.
