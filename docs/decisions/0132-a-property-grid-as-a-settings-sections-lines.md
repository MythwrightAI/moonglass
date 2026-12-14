# 0132: A property grid as a settings section's lines

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's settings sections head a part with a switch: its label in the words' ink at 12 px and 600, growing, the
switch at the line's end, 30 by 18 px with a 14 px knob, on in the words' ink with the ground's knob and off on the
third grey with a strong line round it, never the accent (`table.css`'s `.switch`, `telemetry.css`'s
`.telemetry-switch`). The kit's `PropertyView` is an inspector's grid: a dim label in a column of 42% beside its value,
13 px, a 16 px switch in the accent. The client's `docs/parity.md` lists the switch setting as gap 177.

## Decision

- **`look="setting"`** on `PropertyView`: no room round the grid, each row a line of its label and its control at the
  end, 10 px apart, the label in the words' ink at 12 px and 600, and the switch drawn as a settings switch.
- **`--mg-switch-off`**, a variable a look sets for a switch's off ground (Mythwright's looks: each theme's third grey);
  where none is set, the words' ink mixed into the ground.

## Reasons

- The rows, their models and their keys are the same; only how they are laid out and inked differs, so a look of the
  part, as `Inspector look="details"` (0113) is.
- A look scoped to the part changes nothing an app drew before: the demo's Line panel keeps its accent switch, and no
  baseline but the new one moves.

## Alternatives considered

- **The switch's measures as variables Mythwright's looks set for every `PropertyView`.** Drafted first: it changed
  the demo's inspector switch in some twenty shots under Mythwright's looks, and an inspector there is not a settings
  section.
- **A new part for a setting with a switch.** It would repeat the grid's rows and their keys.

## Consequences

- The other rows (a choice, a number, words) keep their controls, laid at the line's end.
- A switch setting's words under it are the app's, as Mythwright's are.

## Where it lives

`src/preact/props.tsx`, `src/styles/propsetting.css`, `src/styles/looks/mythwright.css`; `test/linesettings.mjs`; the
demo's Line settings (`demo/linesettings.tsx`).
