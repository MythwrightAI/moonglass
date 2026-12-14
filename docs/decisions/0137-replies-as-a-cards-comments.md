# 0137: Replies as a card's comments

## Status

accepted

## Date

2026-12-14

## Context

`Replies` (0103) draws a page's discussion as Mythwright's page draws it: a count, a box to post, each reply unboxed at
13 px with Reply and Mark under it, eight deep. Mythwright draws what was said on a card otherwise: the box to say
something first (64 px, Public beside Say), each comment a box on the raised ground with its face and "said · the time"
in an 11 px line, its words at 13 px and its reactions, the replies one step in by a rule, and Reply under the thread.
The client's `docs/parity.md` lists it as gap 167; its `card-comments` readings fail on it.

## Decision

- **`Replies`' `look="card"`** draws them so: two deep, no count and no Mark, Reply under each thread opening a box for
  the thread (Enter or r on any of its replies opens the same).
- **`after`** is what the app draws under a reply's words inside its box (its reactions); **`postBeside`** what it
  sets at the post box's left (a mark of who may read it); **`postSaid`** the post box's words; **`verb`** what a
  line says after the name ("said", "replied" under another).

## Reasons

- A card's comments and a page's replies are the same thing to the kit: replies from plain values, answered by the app.
  The tree, its keys and its folds stay one; only how they are laid out and what stands beside them differs.
- Reactions and a public mark are the app's: the kit gives them a place, not a meaning.

## Alternatives considered

- **A part of its own for a card's comments.** It would carry the tree, the keys and the boxes twice.
- **The comments as `MessageList` lines.** A message list is laid out by measured heights for a channel's many lines,
  with no thread under one and no box to post at its head.

## Consequences

- `Replies` with no look draws as before. An app that wants a card's comments only names the look and hands in its
  reactions and its mark.

## Where it lives

`src/preact/replies.tsx`, `src/styles/replies.css`; `test/cardcomments.mjs`; the demo's Reading.
