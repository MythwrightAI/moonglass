# 0072: The look's text, its buttons and a page's type, as tokens

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client is measured beside the same client drawn by moon glass, to the half pixel. Its text is on lines
1.45 times its size everywhere, where the kit's root took the font's own; its buttons are 28 px, where the kit's are at
least 34 px. Its pages draw their headings, room, code, tables, links and contents' title in ways of their own. The
kit's own pictures were to stay as they are, and an app was not to reach them with CSS of its own (gaps 30, 31 and 33).
The client's one main action of a view (Send, New, Share) is a button in the accent (gap 40). ArgoFab's question is
16 px and 0.9 hundredths of the window's width, where the display type's constant was 12 px written in.

## Decision

- **`line`**: the line height the look's text inherits from the root. 0, the usual, is the font's own (`normal`): a
  number token may say what its variable is at 0 (`zero`).
- **`button-height`**: a kit button's height (`mg-control mg-button`) times `--mg-tall`. Unsaid, the button is as before
  (at least 34 px, as tall as its words and padding). Said, it is that height, its line centred by padding worked out
  from the line height (`1lh`); the derived variables have no value while the token has none, so each falls back.
- **Mythwright's looks** say both, 1.45 and 28 px; a value the app applies lies over the look's.
- **A primary button** is `mg-button primary`: the look's accent, the ink drawn on it (`--mg-accent-ink`, else the
  ground), weight 600, at the control height like any other.
- **`display-base`**: the display type's constant (12 px), to which `display-vw` adds its share of the window.
- **A page's type is tokens**: the room after a paragraph and between list items, the second and third headings (size,
  weight, rule, ink, case), code blocks (size, the head with its language and Copy, Copy alone), tables (width, size,
  rows-only lines), a link's ink and the contents' title. Each default is today's value. Compact prose keeps its own
  headings, whatever a page's are.
- **A token's variable is never one the stylesheets keep for a colour**: a test reads every stylesheet for it.

## Reasons

- Tokens already apply while the app runs, refuse a bad value in a sentence and keep the last good one; a look can
  say them as variables. An app matches another's pictures by values, never by CSS of its own.
- A button drawn at a fixed height must still centre its words at any line height, size and density.
- The first name tried for the line height's variable, `--mg-line`, was already a line's colour, and took the
  borders with it; the test keeps it from happening again.

## Alternatives considered

- **The line height as 1.2 by default.** Close to the font's own, but not the same pixels; every shot would move.
- **A button laid out as a flex box, its words centred.** Its words would stand 2 px lower at the defaults.
- **A page variant of prose (`variant="page"`) with Mythwright's numbers.** It writes one app's numbers into the kit;
  tokens let any look say its own.
- **A choice that sets several variables at once.** More than these needed: a head and its Copy are two choices.

## Consequences

- A bare `mg-button` with no `mg-control` is not held to the height; it is drawn by its container.
- A look that says the line height moves the text of parts that took the font's own; Mythwright's looks' shots changed.
- A full-width table beside something floated at the side of the words may run under it; the demo folds its contents
  for the picture.

## Where it lives

- `src/core/tokens.ts` (`line`, `button-height`, the `prose-*` tokens, `contents-title-size`, `zero`),
  `src/styles/moonglass.css` (the primary button), `src/styles/prose.css`, `src/styles/places.css`, `src/styles/stage.css`
  (`display-base`), `src/styles/looks/mythwright.css`;
  `test/tokens.test.ts`, `test/looks.mjs`, `test/prose.mjs` (the shot `prose-page`).
