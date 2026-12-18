# 0195: A link alone on its line as a card

## Status

proposed

## Date

2026-12-18

## Context

Mythwright's pages draw a link alone on its line as a card: the page's headline, what it says, the site with its icon, the
day it was written and its picture, and several such links as a feed. The client built on the kit draws a stand-in of its
own, against its rule that the kit draws every part (moonglass-178). The kit had a chip for a page named among words (0168)
and a line for a page under another (0079), neither of which is this.

## Decision

- **`LinkCard`** draws one link from plain values the app hands over. It is one real link to a tab of its own, made of spans
  so that it may stand in a paragraph. The kit fetches nothing about the page it leads to and loads only the icon and the
  picture at the addresses given, each held to `loadableImage`; the link is held to `safeHref`.
- **The app may take a plain press or Enter** (`onOpen` answering true), as `Prose`'s `onLink` does. A press with a key held
  or another button is the browser's, and the app is not asked.
- **`LinkFeed`** is a list, named Bookmarks unless said: two to a line where the feed is 640 px wide, never three, and one
  left alone keeps half the width. The card turns at 460 px. Both go by their own width, not the window's.
- **`Prose` asks `linkCards`** for each link alone on its line: a paragraph of one link, or of links with a line break
  between each. Cards that follow one another are one feed. Null leaves the link as written and ends the run.
- Keyboard focus is the kit's glow (0162), where Mythwright's client of before draws a ring.

## Reasons

- The measures are those the client's lead read from Mythwright's client of before, so a page looks the same in both.
- A real link keeps what people do with links: open it apart, copy its address, read where it leads.
- What a page says of itself is had by a server that may fetch it. The kit holds no such authority, and says only what it
  is given.

## Alternatives considered

- **The `links` hook of `Prose` drawing each card.** It draws one link at a time inside its paragraph, so a run could not be
  one feed, nor a list for whoever reads it by ear.
- **Every link in a page a card by itself.** The app knows which pages it has read and which it would rather leave as words.
- **As many to a line as fit.** Mythwright's read-only feed does so, its editor two at most; the client's pages were measured
  against the editor, and one layout serves both.

## Consequences

- Links on lines with neither two spaces nor a backslash at their ends are joined into one line by Markdown, and stay words.
- Nothing changes in a page whose app gives no `linkCards`.
- Cards are for pages. A message list keeps its own link card, drawn by the app.

## Where it lives

`src/core/linkcards.ts` (`test/linkcard.test.ts`), `src/preact/linkcard.tsx`, `src/styles/linkcard.css`, `linkCards` in
`src/preact/prose.tsx`, the demo's Link cards (`demo/linkcards.tsx`); `test/linkcards.mjs` with the shots `link-cards` and
`link-cards-narrow`.
