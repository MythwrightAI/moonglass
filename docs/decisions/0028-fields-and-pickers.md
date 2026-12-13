# 0028: Fields and pickers are the kit's

## Status

accepted

## Date

2026-12-13

## Context

The inventory's second step (`docs/mythwright-inventory.md`, item 4): Mythwright's client writes its own fields, a
select that looks like a text field, a tag box, and date and colour pickers in place of the browser's, and shows each
refusal of the server as a sentence beside the field it concerns. moon glass had property rows and a cell editor, but
no field for a form.

## Decision

- **A field is its label, its control and its sentence** (`Field`): the control given the label's id,
  `aria-describedby` and `aria-invalid`; under it the problem (the server's refusal or the field's own, as an alert)
  or a hint. `FieldGroup` turns fields off together, as a fieldset with its legend.
- **The pickers are the kit's, never the browser's**: `Select` (a button that looks like a field, a list below it by
  the arrows and letters), `TagBox` (chips, offers as one types, Enter or a comma adds, Backspace takes the last),
  `DateField` (typed as ISO, day first or a word, read as it is left; a calendar by Alt+↓, moved by the arrows and
  PageUp and PageDown) and `ColourField` (hex typed, or a square of saturation and value moved by the pointer or the
  arrows, a hue slider and swatches). Every popup opens below its field by presence, takes the keyboard and gives it
  back, and closes on a press outside.
- The rules are pure (`src/core/field.ts`): a month's weeks, the keys through it, a date read with a sentence for what
  cannot be, colours between their forms, a colour's keys, a tag box's keys and what it offers.

## Reasons

- The inventory's order: forms, table cells and settings all need fields, before the composer, the board and the
  table views that use them.
- The browser's own pickers look different everywhere and cannot be themed or keyed alike.

## Alternatives considered

- **Native `<input type="date">` and `<input type="color">`.** Unthemable, unlike from one browser to the next, and
  their keys are not the app's.

## Consequences

- An app shows a server's refusal by giving the field its sentence; nothing else.
- `test/field.test.ts` holds the rules; `test/fields.mjs` checks each field by keys and pointer in the demo's New order.

## Where it lives

- `src/core/field.ts`; `src/preact/fields.tsx`; `src/styles/fields.css`; `demo/order.tsx`.
