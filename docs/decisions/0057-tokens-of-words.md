# 0057: Tokens of words: a line, a list of lines and a choice, through the same apply, refusal and last good value as the numbers

## Status

accepted

## Date

2026-12-13

## Context

Decision 0052 made the values an app tunes by eye into layout tokens: numbers, each checked on its own, applied while
the app runs, a refused one said and its last good value kept. ArgoFab's look.toml also says things in words: the front
screen's line, a list of examples its field types out in turn, and the backdrop drawn behind (bubbles, flowers or
none). These went around `app.tokens`, each read and checked by ArgoFab's own code.

## Decision

- A token is a number (as before), `text` (one line by default, or lines), `list` (lines of text) or `choice` (one of a
  few names, said exactly).
- Each kind has its own checks and its own sentence. A text has a length and no line break unless it may run over
  lines, and is never empty unless allowed. A list has a number of lines, each one line and never empty. A choice
  written another way (another case, a space) is pointed to the one meant.
- They go through the same `apply`: taken at once and told to listeners, a refused one keeping its last good value, a
  whole look putting back what it does not name. A list is copied and frozen as it is taken.
- A text or a choice may set a CSS variable: a text as a CSS string, a choice as its name. A list sets none.
- `text`, `lines`, `choice` and `number` read a token as its kind, and one read as another is the app's mistake.

## Reasons

- One path for everything a look says: an app that reads a file of a look hands all of it to `apply`, and every slip
  in it is said the same way.
- A choice spelled another way is the commonest slip in a file written by hand. Pointing to the one meant says what to
  do next.
- Freezing a list as it is taken keeps the value applied from changing under the app that gave it.

## Alternatives considered

- **Any value an app likes, checked by a function it gives.** Each app would write its own sentences, and the kit could
  not say what a token takes in a file of every token.
- **A choice as a number (an index).** A file would say `backdrop = 1`, which a person cannot read.
- **Text as a CSS variable always.** Most words are not styles, and a list has no CSS form.

## Consequences

- `get` now reads a number, a text or a list. Code that wants a number reads it with `number`.
- An app's own token must start at a value it takes, else `define` throws a sentence.
- What ArgoFab checked itself for its words can be the kit's.

## Where it lives

- `src/core/tokens.ts`; `test/tokens.test.ts`, `test/words.mjs` (the shot `tokens-words`); `demo/tokens.tsx`,
  `demo/bubbles/main.tsx`, `demo/views.css`; `docs/parts.md`.
