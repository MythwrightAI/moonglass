# 0187: A document written in Markdown is a MarkdownEditor, beside the app's own editor

## Status

accepted

## Date

2026-12-16

## Context

Fresh writers of an app asked for a formatted text editor six times (moonglass-165): notes with some formatting, a page with
headings and lists, a description that is kept. Decision 0106 leaves an editor that hides the marks to the app's own engine,
with the kit drawing what stands at its caret. Those writers had no engine; the kit had every piece but the editor: the row of
tools and what each does to Markdown (`ComposerTools`, `format.ts`), and `Prose` to read it.

## Decision

- **`MarkdownEditor` writes Markdown in the browser's own box** with the kit's row of tools over it, and reads it with
  `Prose` beside it, in its place, or one over the other where the room is narrow.
- **The words are the app's**: told on each change, kept where it likes, with how that went said at the row's end.
- **Writing as a document is written**: a list goes on as Enter is pressed in it and ends on an empty item, and each change
  a tool or a key makes is one edit that the browser's undo takes back. A task ticked where it is read is ticked in the words.
- **0106 holds**: an editor that hides the marks as they are written is still the app's own, with `BlockMenu` and `FormatBar`.

## Reasons

- Markdown is what an app keeps anyway, and `Prose` already draws it without HTML; nothing new is taken in.
- The browser's box brings selection, spelling, input methods and undo, which a box of the kit's own would have to write again.

## Alternatives considered

- **Words in the list alone**, pointing at the pieces. Each writer asked for an editor by name, and would have had to put the
  same pieces together again, with the list rules (Enter in a list, one undo) left to each.
- **An editor engine in the kit.** It waits on the owner's word (0106).

## Consequences

- An app that wants what it writes to look as it reads while it is written brings its engine, as 0106 says.
- The pure rules are `src/core/markdownwrite.ts`, with their tests.

## Where it lives

`src/core/markdownwrite.ts`, `src/preact/markdowneditor.tsx`, `src/styles/markdowneditor.css`; `test/markdownwrite.test.ts`,
`test/markdowneditor.mjs`; the demo's Shop notes.
