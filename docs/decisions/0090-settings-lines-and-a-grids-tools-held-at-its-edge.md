# 0090: Settings lines, and a grid's tools held at its edge

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client is to look as it did when moon glass draws it. Its Settings beside a table and a page's Details are
one list of lines, each an icon, words, a value at the right and a chevron that opens a part in the list's place (60);
the new client stands a `PropertyView` with buttons under it in for each. Its Pipelines page keeps a row's Actions at
the grid's right edge however far the grid is scrolled sideways (68), where `rowTools` stood past the columns and
scrolled out of sight. And a grid's row could be opened only through a cell the app drew, where cards, lists and the
calendar open a row by Enter or a double press.

## Decision

- **Settings lines are a part of their own, `SettingsLines`**: groups of lines as plain values (`core/lines.ts`), each
  a button where it does something, words only where it does not; the keys along the lines that may be pressed are a
  pure function (`lineStep`). What a line opens is the app's to draw: the part keeps no state but where the keys rest.
- **A grid's tools held at its right edge are an option, `toolsPinned`**: sticky cells under a head of their own, on a
  solid ground, the usual kept.
- **A grid opens a row through `onOpen`**: Enter or a double press on a cell that is not to be edited; a cell that is,
  is edited, as before.

## Reasons

- `PropertyView` is a property grid for values typed in place (numbers scrubbed, choices, switches) in the code's type;
  settings lines act and open, in the words' type. Options on it would give one part two looks and two sets of keys.
- A list that opened its own parts would need their trail and its own back; the side peek's trail (0058) and the app's
  places already keep one.
- Sticky cells keep one grid, its windowing and its widths; a second grid of the tools beside the first would have to
  be scrolled with it and kept to its rows' heights.
- Editing stays first because a grid that edits uses Enter to edit; a row of cells that cannot be edited has nothing
  else for Enter to do.

## Alternatives considered

- **`PropertyView` with an `action` row kind.** Its rows are laid out as label and value columns in the code's type;
  the client's lines are one row of words with the value pushed right.
- **A separate Open command with its own key.** One more key to learn for what Enter does everywhere else in the kit.

## Consequences

- An app whose grid edits every cell opens a row from a cell of its own, a tool, or a menu; Enter edits there.
- A pinned tools column takes its ground from `--mg-pinned-ground`, or the head's over the page's: an app whose table
  stands on another ground says it.

## Where it lives

- `src/core/lines.ts`, `src/preact/lines.tsx`, `src/styles/lines.css`; `src/preact/table.tsx` (`toolsPinned`,
  `onOpen`), `src/styles/table.css`; `test/lines.test.ts`, `test/workshops.mjs` (the shot `settings-lines`);
  `demo/workshops.tsx` (Alt+Shift+O).
