# 0123: A design token's value drawn by its kind

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's design library lists its tokens in a table of Light and Dark, each value drawn as what it is: a colour's
swatch, a length's bar, a radius's corner, a family or weight in itself, a type style's sample over what it comes to, a
shadow, a curve, and a value that points at another token as a chip naming that token (`views/designtokens.tsx`,
`.dt-*`). The client drew each value as its words in the kit's `FigureTable`, a colour's with a small swatch of its
own. Its `docs/parity.md` lists this as gap 130.

## Decision

- **`TokenValue`**: a value by its kind (`colour`, `length`, `radius`, `font`, `weight`, `type`, `shadow`, `curve`,
  `words`), measured as Mythwright's: a line 28 px tall at least, 2 by 6 px in, the sample 8 px before the words in the
  monospace at 12 px; a reference a chip in place of the words; a button opening the app's editor where `onPress` is
  given. It stands in any cell (a `FigureTable` column's `said`).
- **What is drawn is CSS the app gives**: a `var()` it has set or a value it has resolved; the kit knows no token format.
- **The curve's path and a bar's length are pure** (`core/tokenshown.ts`), with tests.

## Reasons

- A token file's format, how a reference resolves and which mode a value is in are the app's (Mythwright's own code),
  so the kit takes only what is to be drawn.
- A part for one cell fits every table the app lays out, rather than a tokens table the kit would have to own.

## Alternatives considered

- **A tokens table part.** It would hold the groups, the modes and the editing, each Mythwright's own and changing.
- **Drawing from the token's raw value.** A reference and a mode's value would need the kit to read the file.

## Consequences

- A type style keeps its words beside a reference: the sample says what it comes to, as Mythwright's does.

## Where it lives

`src/preact/tokenvalue.tsx`, `src/core/tokenshown.ts`, `src/styles/tokenvalue.css`; `test/tokenshown.test.ts`,
`test/designtokens.mjs`; the demo's Design tokens (`demo/designtokens.tsx`).
