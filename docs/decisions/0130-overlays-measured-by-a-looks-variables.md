# 0130: The palette, the search, the keys' sheet, a dialog's place and a toast by a look's variables

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client draws its command palette and its search 780 px wide 12vh from the top, its keys' sheet 620 px
wide, every dialog 12vh from the top unless it is too tall for that, and a toast 380 px wide 40 px from the right and
60 from the foot (`dialogs.css`, `commands.css`, `style.css`). The kit draws them its own way: the palette 560 px at
14vh, the sheet 760, a dialog centred, a toast 420 px 16 px from the corner. The client's `docs/parity.md` lists these
as gaps 152, 153, 180 and 181, fifteen readings.

## Decision

- **Every measure that differs is a CSS variable** of the part, its default the kit's own value, so nothing changes
  where a look sets none.
- **Mythwright's looks set them** in their common block, as they set the line height and a button's height (0072).
- **A dialog's lift** is `translate`'s second value: `min(-38vh, -50%)` stands a short dialog 12vh from the top and
  keeps a tall one centred, with no measuring by script.

## Reasons

- The parts, keys and words are the same; only measures differ, and they differ by look, not by app: every app worn
  in Mythwright's looks would want them.
- Variables with defaults leave the kit's own looks to the pixel, which their baselines hold.

## Alternatives considered

- **Layout tokens (`app.tokens`).** A token is a value a person or an app tunes while it runs; these are what a look
  is, and a token per measure would crowd the tokens a person sees.
- **An option on each part.** The palette, the search and the sheet are drawn by the frame, not by the app.

## Consequences

- A dialog in Mythwright's looks stands high on the window, as its client's do; the checks that shoot one in those
  looks take their shots again.

## Where it lives

`src/styles/moonglass.css`, `src/styles/parts.css`, `src/styles/dialog.css`, `src/styles/menu.css`,
`src/styles/looks/mythwright.css`; `test/overlays.mjs`.
