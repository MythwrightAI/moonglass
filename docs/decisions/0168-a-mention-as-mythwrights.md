# 0168: A mention as Mythwright's

## Status

accepted

## Date

2026-12-15

## Context

mythwright-client's M8 waits on five parts the kit draws, the client never drawing its own (its decision 0001):
moonglass-126, the first a mention of a person, agent, page or card. Mythwright's client draws somebody named with `@`
as underlined words that show who they are (`views/mentioned.tsx`, `mentioned.css`), and a page as a chip of its
site's icon and headline (`views/mention.tsx`, `bookmarks.css`). The kit's `Prose` marks (0071) already let an app
draw what a pattern matches as elements.

## Decision

- **`MentionChip`** draws a mention of a `kind`: `person` and `agent` as their words underlined 1 px in the strong
  line 0.2em under them, `page` and `card` as a chip 5 px in on the look's third grey, a 14 px icon (the app's, or a plain
  ring) 4 px before its title at 500 over a 1 px rule.
- **What it opens and who it is are the app's**: `onOpen` makes it a button, opened by a press, Enter or Space; `card`
  is shown under it while it is pointed at (after 350 ms) or has the keyboard, and Esc puts it away; `says` is its words
  for whoever cannot see the card. The kit decides nothing of who may see whom.
- It is drawn in prose through a mark's `draw` and in any field's value alike.

## Reasons

- The contract Mythwright's client draws, so the client can draw M8's pages with the kit's parts alone.
- Marks already find the words; a part for what they become keeps every app's mentions alike.

## Alternatives considered

- **A mention as a `Prose` syntax of the kit's.** What a mention is written as is the app's (`@name`, `@[words](url)`,
  a card's id); the kit would have to know Mythwright's grammar.
- **The comment's `.mg-mention`.** It draws a name only, with no card, chip or keys; it stays as it is, apart.

## Consequences

- A mention is reachable by Tab only where it opens something or has a card.
- `test/rootclass.test.ts` keeps its classes (`.mg-mentioned`, `.mg-mention-chip`) apart from the comment's.

## Where it lives

`src/preact/mention.tsx`, `src/styles/mention.css`, the demo's Mentions (`demo/mentions.tsx`); `test/mentions.mjs`
with the shot `mention-chips`.
