# 0102: A choice's options as a list of tags, and a settings line chosen by a box

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's Edit properties lists a choice's options as one list: a row an option drawn as a tag in its colour, a grip
at its left to drag it (or Alt and an arrow), its colour and what it means opened from a swatch beside it, Rename and
Remove at its right, a box at its foot to add one (`views/shaping.tsx`; gap 104). The kit's `TagBox` adds and removes
tags in a row with no order, no rename and no colour. Mythwright's History chooses two revisions to compare by a box at
each line's left, the line itself opening the revision (`views/topichistory.tsx`; gap 107); `SettingLine` had no box.

## Decision

- **`OptionsList`**: a choice's options as Mythwright's, every change (order, add, rename, remove, colour, what it
  means) the app's to answer, a refusal said under the list in the error ink.
- **An option's colour is one of the app's colours**, each named by the app and drawn as one of the kit's nine tag
  tones (`OptionColour`); an option without one wears the tone its name comes to. Names typed are taken trimmed, never
  empty and never one the choice has (`core/options.ts`).
- **A settings line's `pick`** puts a box at its left; ← on the line goes to its box and → back, Space turns it.

## Reasons

- Mythwright's client moves onto the kit without looking any different.
- Colours as the app's names over the kit's tones keep every look's colours the look's own, and Mythwright's colour
  names its own.

## Alternatives considered

- **`TagBox` with an order and a menu a tag.** Its row of tags is for choosing several, not for editing what a choice
  offers; the two are different things in Mythwright too.
- **A checkbox column in `SettingsLines`' head.** History's box is a line's own; a column would stand over lines with
  none.

## Consequences

- The client's `OptionsPart` and the row of boxes over History's lines can go.

## Where it lives

`src/core/options.ts`, `src/preact/options.tsx`, `src/styles/options.css`, `src/core/lines.ts`, `src/preact/lines.tsx`,
`src/styles/lines.css`; `test/options.test.ts`, `test/properties.mjs`; the demo's Properties.
