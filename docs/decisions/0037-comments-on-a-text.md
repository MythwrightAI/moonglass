# 0037: Comments stand in a margin beside the words they are on, fed through a source

## Status

accepted

## Date

2026-12-13

## Context

The inventory's seventh step (`docs/mythwright-inventory.md`, item 9). Mythwright's client comments on a page's words
and on records: threads of replies folded past three, in a margin beside the words chosen, `@` people and agents,
what is sent drawn at once and faint. moon glass had pins (comments at a spot on a surface) and the composer's
sending (0029), but nothing on words.

## Decision

- **A thread is on words** (`src/core/comments.ts`, pure): its anchor is where the words start and end and what they
  said (`anchorOf`), found again where the text moved them, the nearest where they are said twice, or said to be gone
  (`anchorNow`). The text is cut where threads' words begin and end, overlaps kept (`stretchesOf`).
- **Fed through a `CommentSource`**: its threads, `start` a thread on an anchor, `reply`, `resolve`, and `listen`; each
  answers yes or a sentence, as the board's and the table's sources do.
- **A thread past three comments shows the first and the last two**, the rest folded behind "Show N more replies"
  (`folded`). `@` names of the people the page knows are mentions (`mentionsIn`); others are words, and a source may
  refuse them (`strangersIn`).
- **The margin** places each thread as near its words as it can be, none covering another, the one chosen or being
  written exactly at its words and the rest pushed off it (`marginTops`). It is read once and written once a draw.
- **`CommentedText`** draws the text with its commented words marked and the margin beside it. Choosing words offers
  Comment, as does Ctrl+Alt+M; a click on marked words opens their thread. A thread open has a reply field (the
  composer, with `@` offers) and Resolve; Show resolved brings resolved ones back; threads whose words are gone stand
  under the margin. What is sent is drawn faint at once (`Sending`); refused, the words go back to the field with the
  sentence. `Discussion` is a thread alone, for a record's comments.

## Reasons

- The inventory and Mythwright's migration plan; the composer and its sending state (0029) are reused whole.
- Anchors that keep their words find them again after an edit, or say they cannot; offsets alone would drift.

## Alternatives considered

- **Pins on the text.** A pin is a spot on a surface; words move as text reflows and is edited, a spot does not.
- **Threads in a list below the text.** The owner's reference (Notion, Google Docs) puts them beside their words, so
  the reader sees what each is about.
- **Ranges kept by the browser (a `Range`).** It does not survive the text being drawn again, nor travel to a server.

## Consequences

- An app gives the text, a source and the people; the rich text editor (item 26) will use the same anchors and margin.
- `test/comments.test.ts` holds the rules; `test/comments.mjs` checks the demo's Spec, with the shot `comments-margin`.

## Where it lives

- `src/core/comments.ts`; `src/preact/comments.tsx`; `src/styles/comments.css`; `demo/spec.tsx`.
