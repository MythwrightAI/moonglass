# 0119: A tone's mark on its own, and a choice of the nine tones

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's board settings list each card type as a small mark in its colour, a ring with a dot in it, beside its name
in bold (`.type-mark`, `.type-name`), and its form chooses the colour from nine round swatches (`.type-colour`). The
kit had the nine tag tones (gap 51) only as a `Pill`'s ground and the icon picker's tints (0112): no mark of a tone
alone, and no choice of one outside the picker. The client drew a type's name as a Pill in its tone and its colour as a
Select. Its `docs/parity.md` lists this as gap 128.

## Decision

- **`ToneMark`**: a tone (0 to 8, or a name it comes to) as a 16 px ring with a dot in it, in the tone's colour.
- **`ToneChoice`**: the nine tones as round swatches 22 px wide and 6 px apart, the chosen one ringed 2 px out in the
  panel's ground and 4 px out in the text's ink; a radio group, the chosen swatch its one stop of Tab, the arrows,
  Home and End choosing (`toneStep` in `core/tone.ts`), each named as the icon picker names its tints.

## Reasons

- The tones keep one meaning in every look: the mark and the swatches take their colour from `--mg-tag` by
  `data-tone`, as a Pill and the picker's tints do.
- A radio group's keys are what a person expects of a choice of one among few, with nothing to open first.

## Alternatives considered

- **The icon picker's tints row on its own.** Its swatches are 18 px, an icon's tint rather than a thing's colour, and
  its keys belong to the picker's grid.
- **A Select of the nine.** It hides the colours behind their names, which is what the client drew meanwhile.

## Consequences

- A choice of fewer tones passes `names`; its values are the places in that list.

## Where it lives

`src/preact/tones.tsx`, `src/core/tone.ts`, `src/styles/tones.css`, `src/styles/parts.css`; `test/tone.test.ts`,
`test/tones.mjs`; the demo's Tools, its Board tab.
