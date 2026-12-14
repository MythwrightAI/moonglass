# 0103: Replies drawn as a tree

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's page discussion draws each reply under the one it answers, a step in with a line at its left, no deeper
than eight, who said it and when over its words, Reply beside it opening a box under it; a long chain starts folded past
its third reply saying how many are under the fold; and a reply may be marked as what answered the page, drawn over the
replies as well (`views/replies.tsx`, `views/topictalk.tsx` and `replies.ts` in its client; gap 106). The kit's
`Discussion` is a thread of comments on words, one level, and `MessageList` keeps threads beside a channel, not under a
message; the client laid the nesting out itself.

## Decision

- **`Replies`**: a list of replies as plain values (`Reply`: its number, the one it answers, who, when, its words),
  drawn as a tree with what answered the page over it, how many replies, and a box to say something on the page. Every
  reply and every mark is the app's to answer: nothing, or a sentence that refuses it, said under its box with the words
  kept.
- **The tree is pure** (`core/replies.ts`): `replyTree`, no deeper than `REPLY_DEPTH` (one answering a reply that deep
  stands beside it); `foldedAtFirst`, a chain longer than five folded past its third reply, never where the fold would
  hide the answer or the reply the page was opened at (`asked`). Mythwright's rules, its numbers kept.
- **The keys walk the tree as drawn**: ↑ ↓ Home End, ← to the reply answered, → into what answers it (opening a fold),
  Enter or r to reply, Esc out of a box back to its reply.
- **No face by default**: Mythwright's replies have none; `faces` puts the kit's `Avatar` before each name.

## Reasons

- Mythwright's client moves onto the kit without looking any different.
- The tree and its folds as functions of plain values are tested without a page, and an app that keeps its own folds
  or draws the replies another way uses the same rules.

## Alternatives considered

- **`Discussion` nested.** It is a thread on words, folded by count and opened as a whole; a tree's fold is a chain's,
  and its box is a reply's own.
- **`MessageList`'s threads.** A channel's thread stands beside the list as a second list; a page's replies stand under
  each other in the page's own column.

## Consequences

- The client's `.mw-talk-under` and `replied.ts` can go.
- Replies on their way (drawn faint with Sending…) are still the app's to draw: the part draws what the app lists.

## Where it lives

`src/core/replies.ts`, `src/preact/replies.tsx`, `src/styles/replies.css`; `test/replies.test.ts`,
`test/discussion.mjs`; the demo's Discussion.
