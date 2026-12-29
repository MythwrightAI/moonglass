# 0219: A letter lower or higher, written `<sub>` and `<sup>`

## Status

accepted

## Date

2026-12-29

## Context

Pages for textbooks need a formula in a sentence to read as it does in a book: vₙ, aₖ, x². Markdown drawn by the kit had
no way to write a small letter that stands lower or higher. Decision 0062 says that HTML written in the text stays text,
so `v<sub>n</sub>`, as written elsewhere, was shown with its marks, and a line beginning so was a box of HTML.

## Decision

A narrow exception to 0062, which holds otherwise. Written exactly `<sub>`, `</sub>`, `<sup>` and `</sup>`, with no
attribute and no space, what stands between is read into values of their own and drawn as `sub` and `sup` elements, as
every mark is, with no markup made from a string. Every other thing in angle brackets stays the words it is. A line
beginning with one of the four is a paragraph's and no block of HTML. One does not stand in another: the inner one is
drawn and the outer's marks are words.

## Reasons

- It is what is written elsewhere, so text brought in reads as it was meant.
- Markdown has no mark of its own for it.
- Nothing but these two is read, with nothing an author may say in them, so nothing of the text becomes markup.

## Alternatives considered

- **`~x~` and `^x^` as marks.** `~~` is taken for struck text, and `^` stands in ordinary words and formulas.
- **The signs the fonts have (ₙ, ₖ).** Most are missing from most fonts, and come out in another font and size.

## Consequences

- Copied as plain words, the letters are just letters (`x2`); no hidden words are put in, which would be copied too.
- A heading's anchor and its line in the contents say the letters alone.
- The letters are three quarters of the size round them and never under 12 px, so in a message (13 px) they are told
  apart by where they stand more than by their size. A lowered p straight over a raised tall letter of the next line
  meets it by 1 px.
- An app that walks the values of `parseMarkdown` or `parseInline` meets the kinds `sub` and `sup`.
- A further tag of HTML needs a decision of its own.

## Where it lives

`src/core/inline.ts`, `src/core/markdown.ts`, `src/preact/prose.tsx`, `src/styles/prose.css`; `test/markdown.test.ts`,
`test/prose.mjs`; [docs/parts.md](../parts.md); the note in `updates/0.432.0.json`.
