# 0018: Inspecting by a click, with the label kept off the content and a grey leader

## Status

accepted

## Date

2026-12-12

## Context

[0016](0016-inspecting-a-backdrops-things.md) showed the targeting display while the pointer was over a bubble, its
label up and to the right unless an edge was near. Seen in ArgoFab, the owner said (2026-12-12): of a bubble just below
the front composer, whose label went up and to the right under the glass field, "try to make it so the tooltip goes
away from the composer"; "make it thin and grey (the line from the bubble to the tooltip)"; and "only show the tooltip
if you click on the bubble." This entry supersedes 0016; what 0016 decided of the readout, the integrity formula, the
display's look, its canvas and its manners holds as it was written, restated here where it changed.

## Decision

- **Chosen by a click** (`inspect: 'click'`, the default, or true): hovering a bubble or petal outside the content and
  the controls draws nothing and shows a pointer; a click or a tap on one locks the display onto it, and it stays as
  the thing drifts until a click on empty space (a click on another thing moves it there), Esc (heard first, so a
  field holding the keyboard does not keep it), the thing popping (RUPTURE, then gone) or fading, or its leaving the
  window. The press is the inspector's alone, and only when it hit a thing: no focus moves (the composer keeps the
  keyboard), nothing is selected, the page's handlers do not hear it. `inspect: 'hover'` keeps 0016's way; false
  turns it off.
- **The label keeps off the content** (`src/core/placement.ts`): candidates with the leader at 45° to the upper right,
  upper left, lower right and lower left, then straight right and left, tried in the order that leads away from the
  nearest place kept clear; the first whose label fits on screen as it is, meets no place with a margin of 12 pixels,
  and whose leader crosses none, is taken. Where no full label fits, the short one (its header and the bar); where
  neither does, the reticle alone.
- **Steady**: the placement holds while it still fits, moves at once when it stops fitting, and moves to a better side
  only once that side has fitted for a second.
- **The leader is thin and grey**: one device pixel, on the pixel grid, a neutral grey at 55% (`--mg-hud-leader`), no
  glow and no anchor dot; the reticle and the label keep the accent.

## Reasons

- The owner's words above: a label hidden under the composer is no label; a display that appears on every pass of the
  pointer is noise over a page meant for writing; the accent belongs to what is chosen, not to the line to it.

## Alternatives considered

- **Pushing the label back inside the window (0016's clamp).** A label pushed in can be pushed onto the content; a
  candidate is taken only where it fits as it is.
- **Choosing the best side afresh every frame.** It flips as the thing drifts across a boundary; a kept side with a
  second's patience does not.

## Consequences

- A scene gives `clearRects()` beside `inspect` and `track`, so the label knows the content.
- `test/placement.test.ts` holds the placement (a region above the bubble, regions all round down to the short label
  and the reticle alone, no flapping under drift, leaders clear); `test/inspect.mjs` holds the click, the pointer, the
  dismissals, the composer keeping the keyboard, and the label off the content for the bubbles nearest it.

## Where it lives

- `src/core/placement.ts`; `src/backdrop/hud.ts` (the click, the cursor, the leader); `inspect` in
  `src/backdrop/layer.ts`; `clearRects` in each scene; `test/placement.test.ts`, `test/inspect.mjs`.
