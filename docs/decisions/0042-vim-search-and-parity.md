# 0042: Vim mode searches, and has what Mythwright's Vim has

## Status

accepted

## Date

2026-12-13

## Context

[0041](0041-vim-mode.md) made Vim mode without `/` and `?`. Mythwright's own Vim (`ui/src/vim.ts`, `vimtext.ts`) has
them, with `n` and `N`, and besides: Ctrl+D and Ctrl+U by half the box, `+` and `-`, `{` and `}`, Delete, and the
`"_` register. It has no macros and no marks (its "recording" is what `.` plays again). The coordinator asked for
parity before the palette.

## Decision

This entry adds to 0041, which holds.

- **Search**: `/` and `?` begin a search typed in the status line (Backspace takes a letter off, or leaves it when
  empty; Esc lets it go); Enter looks, forward or back, round the ends, as plain words; Enter on nothing looks for the
  last again. `n` and `N` find it again either way, with counts, in Normal and Visual. `*` and `#` look for the whole
  word under the caret (cheap, and not in Mythwright's).
- **Motions**: Ctrl+D and Ctrl+U by half the lines the box shows (the binding measures it), `+` and `-` (and Enter) to
  the next and last lines' first letter, `}` and `{` by paragraph; operators take them as any motion.
- **Delete** takes the letter under the caret; **`"_`** takes words to nothing, the registers kept as they were.
- **Not made**, as in Mythwright: macros and marks.

## Reasons

- Parity with Mythwright's Vim, whose client is moving onto moon glass.

## Alternatives considered

- **Searching by regular expression.** Mythwright's searches plain words; a pattern a person types is more often
  meant as words.

## Consequences

- `test/vim.test.ts` holds the searches and motions; `test/vim.mjs` searches in the demo's Notes.

## Where it lives

- `src/core/vim.ts`; the half box in `src/preact/vim.ts`.
