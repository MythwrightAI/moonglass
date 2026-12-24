# 0210: Room below the last line of code, real lines kept out of the text

## Status

proposed

## Date

2026-12-23

## Context

A code editor leaves room under the last line, and a press there puts the caret on it. `CodeView` (0087) ended at its last
line. An app that drew lessons' code in cells drew three numbered lines under each by its own CSS and put a false caret on
them when they were pressed, writing newlines into the box only as something was typed. The owner asked, 2026-12-23, that
the room be the kit's, as real lines the caret reaches.

## Decision

- **`roomBelow={n}`**: the box holds the text and `n` newlines under it, drawn as `n` empty, numbered lines. The caret
  reaches them by a press and by the arrows, as any line.
- **Kept out of what is told back** (`outOfRoom`): the room is the box's last `n` newlines; what `onChange` is told is the
  box without them. A line written in the room is the text's, with the empty lines over it, and the room is made whole again
  under it in the same change, so one undo takes it back. Backspace on a line of the room steps the caret back and takes
  nothing away. A change that took lines of the room some other way (Tab, a cut, a drop) has it made whole after it; one
  undone or done again is left as the browser's undo has it.
- The bar counts the text's own lines.

## Reasons

- Real lines are what a person's caret, the arrows and the browser's own undo already know; a false caret has to learn each.
- The text an app keeps is its own: the room is how it is drawn, never part of it.

## Alternatives considered

- **Numbers drawn under the box by CSS, and a false caret.** The arrows could not reach them, and the caret was drawn, not had.
- **The room as part of the text**, trimmed by the app. Every app would trim it, and a text's own last newline could not be
  told from the room.

## Consequences

- A text the app gives is drawn with its room; a change of `roomBelow` draws it again.
- `test/code.test.ts` holds `withRoom` and `outOfRoom`; `test/study.mjs` presses, types, undoes and steps in the room.

## Where it lives

`src/core/code.ts` (`withRoom`, `outOfRoom`), `src/preact/code.tsx` (`roomBelow`); `demo/study.tsx`, `test/study.mjs`.
