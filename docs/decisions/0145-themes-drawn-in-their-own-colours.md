# 0145: Themes to choose from, each drawn in its own colours

## Status

accepted

## Date

2026-12-14

## Context

Gaps 145 and 188 of Mythwright's client: Mythwright's Settings lists its themes as cards, each drawn small in its own
colours whichever the page wears (`.theme-sample`, themepanel.css, `views/themes.tsx`): a bar of six colour dots over
the theme's name, what it is and whether it is in use, 116.2 px tall, at least 190 px wide; the themes that ship first,
then those offered to everybody and one's own under small headings at 12 px; Save as a file and Withdraw under a card.
moon glass had no such part, so the client listed themes as a Panel's lines (57.7 px) under a 15 px heading.

## Decision

`ThemeSamples`: groups of `ThemeSample`s (an id, a name, what it is, the kit's variables the card wears as `colours`,
its bar's `dots`, the app's `acts`), drawn as Mythwright's, a radiogroup with one stop of Tab, the arrows, Home and End
along the cards through the groups, Enter or a press choosing (`onChoose`, the app's). A card's colours are set on that
card alone, so a theme is seen as it is.

## Reasons

- Mythwright's client is the reference for 0.6.
- The colours are the app's to give as the kit's variables: the kit wears no theme it does not ship (gap 146 stays the
  app's to map), and knows nothing of what a theme of the app's means.

## Alternatives considered

- **A Panel's lines with a swatch row.** The client's stand-in; it is not what Mythwright shows.
- **Cards drawn by a look name** (`data-theme`). It reaches only the looks the kit ships, never one somebody made.

## Consequences

- The app maps a theme's colours to the kit's variables it hands each card.

## Where it lives

`src/preact/themesamples.tsx`, `src/styles/themesamples.css`, `demo/themes.tsx`, `test/themes.mjs`.
