# 0052: Layout tokens are data an app applies while it runs

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab tunes its panel by eye from a `look.toml` it follows live: the slides' first line, the gaps, the column, the
chevrons' distance, the fit levels, the type, the motion and the backdrop (its decision 0033). Mythwright card 1381 makes
a file that delivers changes live general. In ArgoFab those values were its own CSS variables and code around moon
glass's `SlideStage`, which had no column, no first-line inset, no ‹ and ›, no fit and no field under it. The owner's
word is that moon glass handles nearly all of the visual layer, so the values, and the parts that read them, belong in
the kit.

## Decision

- `app.tokens` (`Tokens`, `src/core/tokens.ts`) holds a table of tokens. Each has a name, a kind (px, ms, number,
  lines, share), a default, a range, a sentence of what it is and, where it is one, the CSS variable it sets. The kit's
  thirteen are `KIT_TOKENS`; an app adds its own with `define`.
- `apply(values)` checks each value on its own. One taken is set on the page's root at once and told to whoever
  listens; one refused is said in a sentence naming the token, what it takes and its default, and keeps its last good
  value. `apply(values, { whole: true })` reads a whole look, as from a file read again: a token it does not name goes
  back to its default. `reset`, `get`, `set` and `values` complete it.
- The parts read the tokens. `SlideStage` takes `column`, `nav`, `fit` and `foot`: its content column, first-line inset,
  ‹ and › outside the column and the field under it. `FitText` is a step smaller, then cut short with "more"; `Clamped`
  is a long text with more and less. `.mg-display` is display type. `<Backdrop tokens>` lays density, speed and pops
  over its scene, taken in place.
- The stage is clipped (`overflow: clip`), never scrolled. A focus or click on a slide drifting in had scrolled it
  sideways for good.

## Reasons

- A value tuned by eye is tuned fastest where it is changed and seen at once. One table keeps each default, check and
  variable together, as ArgoFab's does, and lets an app write a file that says every token.
- Checking each value on its own means one slip in a file never loses the rest; a whole look puts back what it no
  longer says.
- CSS variables move the layout with no reload and no render. What is not CSS (the backdrop's scene) is told through
  `listen`.
- The framed stage is opt-in, so an app drawing its own frame around `SlideStage` (ArgoFab's carousel) is unchanged.

## Alternatives considered

- **Each part takes its values as props.** An app would carry every value to every part, and a file applied live would
  re-render the whole tree.
- **Variables only, with no table.** Nothing would check a value, say what is wrong with it, keep the last good one,
  or let a file list what may be set.
- **Reading a TOML file in the kit.** Where the look comes from (a file followed by a server, a factory's event, a
  setting) is the app's; the kit takes values.

## Consequences

- A new tunable value in a part is a row of `KIT_TOKENS` and a variable read with its default as the fallback.
- The parts' defaults stay in the style sheet's fallbacks too, so a page is right before any look is applied.
- `test/tokens.mjs` holds the layout to each token applied, with no reload. Its shot is `tokens-layout`.

## Where it lives

- `src/core/tokens.ts` and `test/tokens.test.ts`; `src/core/stage.ts` (`fitNext`, `navOf`) and `test/stage.test.ts`.
- `src/preact/stage.tsx`, `src/preact/fit.tsx`, `src/styles/stage.css` and `src/preact/backdrop.tsx`, with the
  scenes' `remake`.
- `src/core/app.ts` (`tokens`); `demo/tokens.tsx` (the Layout, Alt+T); `demo/bubbles/main.tsx`; `test/tokens.mjs`.
