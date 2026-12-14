# 0155: The targeting display in the look's own colours

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14 (moonglass-101), on the backdrop's targeting display over a bubble or a petal: "these need
different colors too, should be more grey / thematic with the background". It drew its frame, labels and bar in the
accent (a cyan by default), its box in a fixed navy and its values in a fixed near-white, whatever the look.

## Decision

- Every colour of the display is a variable of the look: `--mg-hud-ink` (frame, reticle, labels, bar; the look's dim
  words), `--mg-hud-ground` (the box; the panel's ground, drawn a little see-through), `--mg-hud-value` (the values; the
  words' own), `--mg-hud-leader` (the faint ink), `--mg-hud-rupture` and `--mg-hud-alarm` (the error's and the warning's
  hues muted toward the dim ink).
- `src/backdrop/hud.ts` names no colour of its own; it reads each variable as the page resolves it.

## Reasons

- Greys of the look sit on the background's own dark or light, as the owner asked; the hues that mean something
  (rupture, the alarm) keep a hue, quieter.
- An app keeps the choice: `--mg-hud-ink: var(--mg-accent)` brings the accent back.

## Alternatives considered

- **Greys fixed in the display.** They would not follow a light look or an app's own colours.

## Consequences

- A test reads `hud.ts` for a colour written in it; `test/inspect.mjs` holds the display grey, the accent back by the
  variable, and its ink and values readable on its ground in dark and light looks.

## Where it lives

`src/backdrop/hud.ts`, `src/styles/moonglass.css`; `test/backdrop.test.ts`, `test/inspect.mjs`.
