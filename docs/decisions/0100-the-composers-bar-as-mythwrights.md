# 0100: The composer's bar as Mythwright's

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's channel composer has one bar over the words: attaching, an emoji button (and `:` with a name typed offers
emoji), bold, italic, underline, strike, the kind of line (Text, Heading 1 to 3), the link, numbers, bullets, quote,
code, a block of code, Widen, a second send (Ask them to discuss, where a message names two who take part) and Send. As
it narrows they drop under "…" in its own order (`toolsfold.ts`; gap 100). The kit's `Composer` drew its tools over
the field and the + and Send inside the field's row, with no emoji, underline, kind of line, Widen or second send, and
`end` took Send's place.

## Decision

- **`layout="bar"`** lays a composer out as Mythwright's: one bar over the words, measured to the half pixel against
  Mythwright's (`composerbar.css`), the composer `composer-width` wide (720) less 20 px either side, its box as wide as
  its bar in the middle.
- **The bar's order and what drops first are plain values** (`core/composerbar.ts`): Mythwright's order, and its drops,
  the block of code first and the second send last, said short ("Discuss") rather than dropped. What drops is measured
  as laid out, one more while the bar spills, all tried again where the room grew.
- **Underline (`++`) and the kind of line are tools** of `formatWritten`; Prose draws `++…++` underlined.
- **`emoji`** puts the picker's button on the bar and offers emoji for `:` and a name in any layout; a whole `:name:` is
  its emoji at once.
- **`wide` and `onWide`**: the app moves the composer where there is room; while wide, Enter makes a line and Ctrl+Enter
  sends. **`second`** (or a function of the words) draws a second send beside Send, which sends with `second: true`.

## Reasons

- Mythwright's client moves onto the kit without looking any different; every one of these is something its channel
  composer has.
- What drops is measured rather than counted from widths, since the second send's words and the app's tools vary.

## Alternatives considered

- **Changing the inline layout to the bar.** ArgoFab's interview and the demo's other composers are drawn inline;
  the bar is an option beside it.
- **The app drawing the bar from `ComposerTools`.** It would repeat the folding and the menus in every app.

## Consequences

- The inline layout is as it was, with underline and Ctrl+U among its tools where an app names them.

## Where it lives

`src/core/composerbar.ts`, `src/core/format.ts`, `src/core/emoji.ts`, `src/core/inline.ts`, `src/preact/composer.tsx`,
`src/preact/composerbar.tsx`, `src/styles/composerbar.css`; `test/composerbar.test.ts`, `test/format.test.ts`,
`test/emoji.test.ts`, `test/composerbar.mjs`; the demo's Channel.
