# 0101: Comments in the margin of a drawn page, found by their quote

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's page marks the words commented on where its Markdown is drawn and stands a card for each beside them in
the margin (`topicmargin.tsx`). A comment's words are found again by their quote, the words either side and the
headings over them, never by a place in the text, since other programs write the file (`anchors.ts`; gap 101).
`CommentedText` draws a text of its own as plain words with offsets into it, so a page drawn by `Prose` could not be
commented on where it stands.

## Decision

- **`CommentedProse`** takes the page the app draws as its children (a `Prose`, or anything of words) and stands the
  kit's margin of threads beside it, fed by the same `CommentSource`.
- **A page is read as blocks of words** from what is drawn (a paragraph, a heading, an item, a cell, a block of code),
  each with the headings over it, and **a thread's words are found by their quote** in Mythwright's order: with the
  words either side as they were, under the same headings first; then under the same headings; then anywhere; else it
  stands under the rest as on words since changed (`core/quoted.ts`). A quote over several blocks is a line of each.
- **An `Anchor` keeps `before`, `after` and `under`** beside its quote; words chosen are kept with them.
- **The marks are the browser's highlights** (`::highlight(mg-commented)`), as Mythwright marks words outside its
  editor: nothing of the app's page is changed. Where a browser has none, boxes are drawn under the words.

## Reasons

- The app's page stays the app's: Prose's elements are drawn by Preact, and wrapping words in marks would fight it.
- Finding by quote is what Mythwright's daemon keeps (`kernel::anchor`), so a thread made by either client is found by
  the other.

## Alternatives considered

- **Prose taking marked stretches.** It would cut its text nodes for marks and need offsets into a text it reads
  itself; a quote over two blocks or over a bold word would be cut in two.
- **Offsets into the page's words.** Lost the moment another program writes the file.

## Consequences

- `CommentMargin` is the margin both parts draw; `CommentedText` is unchanged in what it does.

## Where it lives

`src/core/quoted.ts`, `src/core/comments.ts`, `src/preact/commentedprose.tsx`, `src/preact/comments.tsx`,
`src/styles/comments.css`; `test/quoted.test.ts`, `test/commentedpage.mjs`; the demo's Spec page.
