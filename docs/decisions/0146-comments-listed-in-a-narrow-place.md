# 0146: Comments on a page listed after its words in a narrow place

## Status

accepted

## Date

2026-12-14

## Context

Gap 183 of Mythwright's client: an article read in a drawer has no room for a margin, and Mythwright lists its threads
after the words instead: "Comments on this article" at 14 px under a rule, a line a thread of its quote cut short and
how many comments, 28 px, and the thread opened held at the drawer's foot with the words in sight over it
(`views/articlewords.tsx`, article.css 48-58). moon glass's `CommentedProse` (0101) had only its margin of thread cards.

## Decision

`CommentedProse layout="list"`: the words marked as before, the threads listed after them under `listHeading`, a line
each (its quote and its count) that opens it, and the one opened, or a new one begun with Ctrl+Alt+M, held at the foot
(sticky) in the margin's own thread card. Esc lets it go. The margin stays the default.

## Reasons

- The same marks, finding by quote and sending as the margin (0101): only where the threads stand changes.
- Mythwright's client is the reference for 0.6.

## Alternatives considered

- **The app lists them itself beside a CommentedProse.** It would need the threads found and the open one, which the
  part keeps.
- **A width at which the margin folds by itself.** Which place is narrow is the app's to know (a drawer, a peek).

## Consequences

- A thread whose words are gone is listed with the rest, not under its own heading.

## Where it lives

`src/preact/commentedprose.tsx`, `src/styles/comments.css`, `demo/specpage.tsx`, `test/commentedlist.mjs`.
