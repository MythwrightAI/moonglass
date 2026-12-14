# 0087: A diff view, and a code view and editor, drawn a row at a time with no outside editor

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's History says what a change changed, and git and review will (the inventory's 21): two texts side by side
or in one column, the words changed marked within a line, kept runs folded, the keys from change to change. The client
asks for a code view and editor too (67): text coloured by language, line numbers, a search, editing with undo, read
only or editable, fast on a long file. No outside editor library is to be fetched without the owner's word.

## Decision

- **The difference is the kit's own** (`src/core/diff.ts`): Myers' fewest steps over lines, then over the words of
  each line taken out and the line put in its place, a line kept too little of said changed whole; past a thousand
  changes a run is said taken out and put in whole. Kept runs longer than three lines either side of a change fold.
- **`DiffView`** draws it in one column (each line's numbers in the older and newer text, − and +) or side by side
  (`layout`, `onLayout`), a row at a time; a fold opened by a press; n and p (F7, Shift+F7) and the bar's arrows from
  change to change, said as `change 2 of 5`.
- **`CodeView`** draws a text's lines coloured by the plain highlighter (0062) beside their numbers, a row at a time,
  with a search (Ctrl+F, Enter and Shift+Enter). **Editable, the browser's own text box lies over the coloured rows**,
  its letters clear and its caret and choice seen, so typing, choosing, the clipboard and undo are the browser's; Tab
  indents the lines chosen and Shift+Tab takes an indent off, each one change undo takes back; Esc gives Tab back.

## Reasons

- A text box over drawn lines is how small editors keep the browser's own typing, its input methods and its undo;
  writing those again is the bulk of an editor library.
- Rows of one height let a file of tens of thousands of lines draw only what is in sight, as every list in the kit does.

## Alternatives considered

- **An outside editor library.** It would bring folding, many carets and grammars; fetching one needs the owner's word,
  and nothing asked yet needs more than this.
- **A box of `contenteditable` lines.** The browser's undo breaks as soon as the lines are drawn anew.
- **Lines that wrap.** A code's lines stay one row each, scrolled sideways, so numbers and rows line up by arithmetic.

## Consequences

- The text box holds the whole text: a file of many megabytes is laid out by the browser as one box, though only the
  rows in sight are coloured.
- Colours are the plain highlighter's, a line at a time from the whole text's tokens: no grammar, no folding of code.

## Where it lives

- `src/core/diff.ts`, `src/core/code.ts`, `src/preact/diff.tsx`, `src/preact/code.tsx`, `src/styles/diff.css`,
  `src/styles/code.css`; `test/diff.test.ts`, `test/code.test.ts`, `test/changes.mjs` (the shot `changes-views`);
  `demo/changes.tsx` (Alt+Shift+D).
