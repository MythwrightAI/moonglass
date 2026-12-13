# 0061: Mythwright's looks as moon glass looks, and a look's scales as layout tokens

## Status

accepted

## Date

2026-12-13

## Context

The inventory of Mythwright's client (row 20, step 10) asks for the client's look as a moon glass look, the same at
every tier, with a light variant and the client's scales: `--size` for every size of text, `--density` for the room
within things, `--tall` for heights of rows and controls, and `--round` for every corner. The client has three themes,
grid iron, rosé pine and tokyo midnight, each dark and light, and a person's look says letters, size, density and
corners in a few words each. moon glass had three looks of its own, dark only, and every size of text and height
written as a number of pixels. The owner's rule (decision 0021) keeps corners nearly square.

## Decision

- **Three looks more**, `grid-iron`, `rose-pine` and `tokyo-midnight` in `THEMES`, carried over colour for colour from
  the client's lists (`src/styles/looks/mythwright.css`). Each is solid at every tier: no glass, glow or drift.
- **Light is `data-light` on the root**, put there by `applyLight` for a look that has a light variant. A person says
  `system`, `light` or `dark`; `isLight` decides, and the system's change is followed while the page is open.
- **The scales are layout tokens** (decision 0052): `size` (`--mg-size`), `density` (`--mg-density`), `round`
  (`--mg-round`), and `letters`, a choice whose variable is a stack of letters the system has (`--mg-font`).
  `--mg-tall` is size times density, in the stylesheet.
- **Every size of text in the kit is written times `--mg-size`**; heights of rows and controls times `--mg-tall`; the
  padding of rows, cells, controls, tabs, menus and fields times `--mg-density`. `test/corners.test.ts` holds the first.
- **What is laid out by number reads the scales**: the windowed table's rows (`useRowHeight`), measured again as the
  root's style changes; the outline measures its own lines.
- **The client's words** (`smaller` to `largest`, `compact` to `roomy`, `square` to `round`, the four letters) come to
  the tokens' values by `lookTokens`, refused in the client's own sentences by `lookRefusal`. `wearLooks` keeps them as
  the app's settings with a palette command each, and `LookSettings` draws them.
- **Corners stay nearly square**: `--mg-radius` is 2 px times `--mg-round`, 1 as usual. The client's own corner (7 px)
  is the word `round` here, and `square` is 0.

## Reasons

- The client moves onto moon glass piece by piece; with its looks and scales here, its pictures do not change as it
  moves.
- Tokens already apply while the app runs, refuse a bad value in a sentence and keep the last good one. A look's
  scales gain all of that, and an app's look file can say them beside the other tokens.
- Writing each size times a variable keeps the usual look identical to the pixel: every shot's baseline held.
- A height laid out by number must match what the stylesheet draws, or rows overlap; one pure `rowHeight` serves both.

## Alternatives considered

- **A look stylesheet per size and density.** Twelve sheets for three sizes by four densities, and no value between.
- **`zoom` on the root.** It scales borders and images too, blurs lines at fractions, and windowed lists would measure
  the wrong heights.
- **Mythwright's corner as moon glass's usual.** It goes against decision 0021; it stays one word away.
- **Light for every look.** moon glass's own looks are made for the dark; a light one of each is work for its own day.

## Consequences

- A new stylesheet writes each size of text times `--mg-size`, or the corners test fails.
- A part that lays out rows by number reads `useRowHeight`, not a constant.
- A light look shows where a part still draws with white of its own; the hover fills go through `--mg-hover`.

## Where it lives

- `src/core/looks.ts`, `src/core/tokens.ts` (`size`, `density`, `round`, `letters`), `src/core/tiers.ts` (`THEMES`),
  `src/styles/looks/mythwright.css`, `src/styles/moonglass.css`; `src/preact/looks.tsx`, `src/preact/scale.ts`,
  `src/preact/table.tsx`; `test/lookwords.test.ts`, `test/corners.test.ts`, `test/looks.mjs`; `demo/help.tsx`,
  `demo/main.tsx`.
