# 0071: Prose for messages, a page's contents, and marks the app draws in the words

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client draws a message's words closer than a page's, with no rule under a heading and across the full
width; shows a page's headings numbered beside it, with Hide; and draws a mention or a card's id in the words as a chip
or a link. Prose (decision 0062) drew every text as a page, and had no way to let the app draw part of the words.

## Decision

- **`compact`**: lines closer, no rule under a heading, the words the full width.
- **`Contents`**: a document's headings numbered from its shallowest level (`contentsOf`: `1`, `1.1`, `1.1.1`), each going
  to its heading in the page as a link in the page does; Hide folds the list by presence to a Show button.
- **`marks`**: what each mark matches (`pattern`) and the element it is drawn as (`draw`, given the match and its
  groups). The words are cut where marks match (`marked`, pure), the earliest first. A mark is drawn in the words only,
  never in code, and the app's element is drawn as an element: its match is handed over as words, never as HTML.

## Reasons

- One prose part serves a page, a message and a page's contents alike, as the client draws them today.
- The app knows what a mention or a card is; the kit knows only where the words match.

## Alternatives considered

- **A second Markdown dialect with mentions built in.** Every app names its things differently.
- **Marks as HTML strings.** The safety prose was built on (decision 0062) would be gone.

## Consequences

- A mark's pattern that matches across a link's words is drawn inside the link's element.

## Where it lives

- `src/core/markdown.ts` (`marked`, `contentsOf`), `src/preact/prose.tsx` (`compact`, `marks`, `Contents`),
  `src/styles/prose.css`; `test/markdown.test.ts`, `test/prose.mjs`; `demo/readme.tsx`.
