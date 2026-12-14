# 0126: A file's head and its text filling the page

## Status

accepted

## Date

2026-12-14

## Context

Mythwright opens a project's file under a head of one line, where it is and the file's name at 15 px with how many
lines and how large beside it, and the file under it filling the page in its editor at 12.5 px on 1.55, with no box
and no search bar until Ctrl+F asks for one (`views/file.tsx`, `.view-head .crumbs`, `.editor`). The client drew it with
the kit's top row (13 px) and `CodeView`'s box under its find bar (lines of 18), the first line 90 px down against 58.
Its `docs/parity.md` lists this as gap 159, seven beside readings failing on it.

## Decision

- **`PageHead look="path"`**: a compact head whose title stands at the end of where it is, both at `page-path-size`
  (15 px), the steps underlined links with " / " between, the title at 650, what is said beside it on its baseline in
  the faint ink at 13 px; its body has no room of its own.
- **`CodeView look="page"`**: no box or bar; lines 12.5 px on 1.55, laid out at that height unrounded, 4 px over the
  first; the gutter ruled at its right, the words 6 px from it (the text box edited over them inset the same); the
  search floating at the top right, shown only once asked for.

## Reasons

- Both are looks of parts the kit has: the head's path and title, the code's rows and search are the same; only how
  they are laid out differs, so options keep one part each.
- A line laid out at its words' own height keeps the rows where the browser draws the words, as Mythwright's editor
  does, where a rounded height would drift a pixel every few lines.

## Alternatives considered

- **A file view part.** It would hold the app's acts (View and Edit, Save, Download) and what a file is, the app's.
- **The top row at 15 px by its tokens.** The top row is 44 px tall with its title at the right of the path's room;
  Mythwright's file head is a compact head's room, so the measures would still differ.

## Consequences

- A find bar that floats covers the end of the top lines while it is open, as Mythwright's does.

## Where it lives

`src/preact/head.tsx`, `src/styles/head.css`, `src/preact/code.tsx`, `src/styles/code.css`, the token in
`src/core/tokens.ts`; `test/filepage.mjs`; the demo's Project file (`demo/filepage.tsx`).
