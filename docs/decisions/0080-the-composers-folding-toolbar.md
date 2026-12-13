# 0080: The composer's formatting toolbar, folding, and the composer drawn flush

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's composer has its formatting tools over the words (bold, italic, struck, code, a link, the lists, a quote,
a code block), on one line at any width: where the row is narrow, the least used go under "…", which offers them by the
keys as by a press. The composer itself is drawn flush, with no box or ground of its own (gap 16, inventory 5). moon
glass's `Composer` had no toolbar, and drew a filled box.

## Decision

- **`Composer tools`**: `true` for every tool, or the tools by name; a row over the words, each tool named by its tip
  with its keys (Ctrl+B, Ctrl+I, Ctrl+E, Ctrl+Shift+X), used on what is chosen with the keyboard kept in the words.
- **What a tool does is pure** (`formatWritten`, `src/core/format.ts`): what is chosen wrapped, or unwrapped where it is
  wrapped; a link with its address chosen to be written; whole lines begun as a list, numbered or quoted, or ended so.
- **Which tools stay is pure** (`foldTools`): the bar's order, the first of `FORMAT_DROPS` leaving first, "…" offering
  the rest in the bar's order; Bold, Link and the bulleted list never leave.
- **`look="flush"`**: no ground or box, the tools over the words, as a channel draws its composer.

## Reasons

- Tools that act on Markdown's marks are rules with cases, kept apart from the drawing and tested alone.
- One line at any width keeps the composer the same height wherever it stands.

## Alternatives considered

- **A toolbar that wraps to a second line.** The composer would grow as the panel narrows, moving what is above it.
- **The tools as the app's own row.** Each app would fold, measure and key them again.

## Consequences

- Ctrl+B, Ctrl+I and Ctrl+E in a composer with tools are the tools', not the app's, while the words have the keyboard.

## Where it lives

- `src/core/format.ts`, `src/preact/composertools.tsx`, `src/preact/composer.tsx` (`tools`, `look="flush"`),
  `src/styles/composer.css`; `test/format.test.ts`, `test/toolbar.mjs` (the shot `composer-tools`); `demo/start.tsx`
  (the Guide's comment).
