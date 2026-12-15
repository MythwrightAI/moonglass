# 0159: A colour's transparency, and the one swatch

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, asked for an editor of colours with their transparency in ArgoFab's preview bar (argofab-20,
moonglass-100), and on the image template's brush and background colours: "when we have a color swatch like this, the
default behavior should be on double click to open a color picker. I think that's something we enforce through
moonglass" (moonglass-103). `ColourField` (0028) gave six-digit hex only, and each template drew its swatches itself.

## Decision

- **`ColourField alpha`** takes and gives a colour with its transparency: a strip under the hue from see-through to
  solid over a checkerboard, the colour written in the form it came in (`#rrggbbaa`, or `rgba()` where it was written
  so), and a colour that is solid given back as it was written, never with an alpha added. A swatch of a see-through
  colour is drawn over the checkerboard. `opened` starts with the picker open. Without `alpha` it is as before.
- **`Swatch` is the one swatch**: a single press is the app's (`onPress`); a double press, or Enter or Space with the
  keys on it, opens the colour field's picker beside it with its words to type into, the colour changing live, Enter
  or a press outside keeping it, Esc putting back what it was; `picker={false}` only shows. **`SwatchPair`** is two,
  the front over the back, with the app's swap and reset beside them.
- **What counts as a swatch**: a colour the app holds, shown as a block of it. The image template's pair and the
  design inspector's colour are swatches now. Colours offered to choose from (`data-offered`, a picker's swatches, the
  nine tones, a text colour menu) are choices, and a colour drawn as part of a value (a token's value, an option's mark)
  is that part's; `PaletteBar` keeps its press (0157), each swatch there named and opening the field at once.
- The rules are pure in `src/core/field.ts` (`readColourAlpha`, `colourWritten`, `alphaKept`); the picker is
  `ColourPicker` with `usePicked`, the same in a field and a swatch.

## Reasons

- The owner's word, above: a double press on a colour edits it everywhere, so no app teaches its own.
- One picker for a field and a swatch: keys, transparency and the form a colour is written in are the same wherever
  a colour is changed.
- A single press stays the app's because a pair already uses it to choose the one in use.

## Alternatives considered

- **A single press opening the picker.** It takes the press a pair needs, and a swatch in a row of tools is pressed
  to choose far more often than to edit.
- **Transparency always on in `ColourField`.** Many colours an app holds cannot be see-through (a page's ground); the
  app says where they can.
- **Each template wiring its own picker.** What the owner asked the kit to end.

## Consequences

- A template's check finds no colour shown as a block outside `.mg-swatch`, a picker or what is offered
  (`test/swatches.mjs`).
- The image template's colours keep X and D, with a small swap and reset beside them for the pointer.

## Where it lives

`src/core/field.ts`, `src/preact/colourpicker.tsx`, `src/preact/fields.tsx` (`ColourField`), `src/preact/swatch.tsx`,
`src/styles/swatch.css`, `src/styles/fields.css`; `src/templates/image/panels.tsx`, `src/preact/inspector.tsx`,
`src/preact/framepalette.tsx`; the demo's Swatches (`demo/swatches.tsx`); `test/field.test.ts`, `test/swatches.mjs`
with the shot `swatch-picker`.
