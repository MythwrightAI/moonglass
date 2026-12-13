# 0079: A page's top row, its type as a look sets it, and the pages under it as blocks

## Status

accepted

## Date

2026-12-13

## Context

A page in Mythwright's client has no big head: a row 44 px tall that stays in sight, where it is (each page above it)
then the page's icon and its title at 13 px and 600, and at the right what the page offers, words then icons (gap 32).
Its words are set by the look (gap 33): most of that is the prose tokens of decision 0072, but a third heading's weight
and a mark before a link that leaves were not. A page under it written into its words is drawn as a block of its own,
the page's icon and its title as it is now, opening it, with "New page" under the last (gap 34); Prose drew a link.

## Decision

- **`PageHead look="top"`**: one row, where it is (`where`, with `sep` between the steps, `/` as Mythwright writes it),
  the page's `icon` and its title, then its `actions`; the body scrolls under it. Its inset is `page-top-inset`.
- **Prose's type**: `prose-h3-weight` (650) and `prose-away-mark` (`none`, or `arrow` before a link that leaves).
- **Prose's page blocks**: `pageBlock(href)` names the links the app knows as pages; a paragraph that is one such link is
  a block (its icon and the title the app says), followed as any link is (`onLink`). `onNewPage` draws "New page" under
  the last page block.

## Reasons

- The client's pages look as today's with no markup of their own, and a page's head is one part with three looks.
- The words stay drawn from plain values (decision 0062): a block is a link the parser already made safe, drawn
  differently, and its title is the app's, as it is now, not the words written when it was linked.

## Alternatives considered

- **A page block as a mark (decision 0071).** A mark is drawn inside a line of words; a block stands on a line of its own.
- **A top row of the app's own over the big head.** The head's buttons, path and stickiness would be drawn twice.

## Consequences

- A page block is only a paragraph that is one link and nothing else; a page linked inside a sentence stays a link.

## Where it lives

- `src/preact/head.tsx` (`look="top"`, `sep`, `icon`), `src/styles/head.css`, `src/preact/prose.tsx` (`pageBlock`,
  `onNewPage`), `src/styles/prose.css`, `src/core/tokens.ts`; `test/pages.mjs` (the shot `page-top`);
  `demo/start.tsx` (the Guide, Alt+Shift+G).
