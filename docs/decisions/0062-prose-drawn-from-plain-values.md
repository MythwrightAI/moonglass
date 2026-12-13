# 0062: Prose is Markdown read into plain values and drawn element by element, never as HTML

## Status

accepted

## Date

2026-12-13

## Context

The inventory of Mythwright's client (row 21, step 10) asks for prose: rendered Markdown with code blocks and Copy.
Pages, comments, a card's body and an agent's answer are all Markdown, much of it written by agents or by people the
reader never met. moon glass drew no Markdown. The usual way, a parser that writes an HTML string set into the page,
makes every bug in the parser or the sanitiser a hole through which a text can run code in the reader's session.

## Decision

- **Read into plain values.** `parseMarkdown` (`src/core/markdown.ts`, its inline parts in `inline.ts`) reads
  headings, paragraphs, quotes, lists with task items, code fenced and indented, rules, pipe tables, footnotes and
  reference links into a tree of plain values. It makes no HTML.
- **Drawn element by element.** `Prose` draws the tree with Preact's own elements. HTML written in the text is a block
  or words of text, never markup.
- **A link leads only where a page may follow**: http, https, mailto, an address on the same site or a place on the
  page (`safeHref`). Any other scheme, however its letters are spelled or split, keeps only the link's words.
- **An image is fetched only through the app.** `resolveImage` turns its address into one the page may load (the app's
  own, a `blob:`, a picture's `data:`), or null, and its words stand in. Without it, no image is fetched.
- **A link inside the page** goes to its anchor without changing the address, the keyboard with it: the app's
  address belongs to its places (decision 0046). Anchors begin with the document's `id`, so two documents keep apart.
- **A plain highlighter** (`src/core/highlight.ts`): comments, strings, numbers, keywords, types and punctuation by a
  few rules a family of languages; a language it does not know is plain. Its marks are the look's colours.
- **Code has Copy**, a button by the keys, which says what it did. **A task item** is ticked only where the app takes
  it (`onTask`); the demo writes it back into the text.

## Reasons

- Nothing a text says reaches the page as markup, so no sanitiser has to be right about every trick.
- Plain values are tested without a browser, and an app can read the same tree for other ends (an outline of
  headings, a search of words).
- The kit fetches nothing of its own (the rule every part keeps); an image is the app's to allow.
- A highlighter of rules is small and fast, and wrong only in colour; a grammar for each language is a project apiece.

## Alternatives considered

- **A parser that writes HTML, cleaned by a sanitiser.** The common way, and the one whose failures are holes.
- **A library for Markdown.** moon glass has no dependencies of its own until the owner says (its rules), and none
  would draw in the kit's own elements.
- **Images loaded by the kit from any address.** A reader's machine would reach whatever a text names.

## Consequences

- What CommonMark leaves to its edges (raw HTML, link reference oddities, nested emphasis of many runs) is read more
  simply here; the cases kept are in `test/markdown.test.ts`.
- An app that wants HTML in its prose draws it itself, on purpose.
- A link the reader cannot follow is shown as words with no sign that it was a link.

## Where it lives

- `src/core/markdown.ts`, `src/core/inline.ts`, `src/core/highlight.ts`; `src/preact/prose.tsx`, `src/styles/prose.css`;
  `test/markdown.test.ts`, `test/prose.mjs`; `demo/readme.tsx`.
