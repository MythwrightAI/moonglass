# 0073: One outline for a side panel and a step rail

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client draws its side panel with a head (a title, icon tools for collapse, expand, a new folder, a new
thing and folding the panel, then a search box with its keys), boxed folds with a tree's lines, an icon per line and
projects in bold (gaps 11 and 12). ArgoFab moves its step rail onto `Outline` and asked for eight things: ← and → on a
step left to the page, a cursor the app follows, several states on a line, a note for a screen reader and a visible
tag, action lines, the current step as where the keyboard lands, a click that opens and shuts a section, and sections
drawn as headings with their counts. Both are trees of lines a person walks by the keys; two parts would drift apart.

## Decision

- **One `Outline`**, each need an option, every default as before.
- **`head`**: a title, icon tools (Expand all and Collapse all by `run`, or the app's own) and a search box with its
  keys said, narrowing the lines as typed; ↓ goes into them, Esc clears it. `focusOutlineSearch` brings the keyboard
  for the app's command. The tools' words are drawn only where there is no head.
- **`fold: 'box'`** draws a square with a plus or a minus; **`guides`** draws a tree's lines (`guidesOf`, pure: a line
  through each depth whose ancestor has a sibling after it, a tee or an end to each line). **`icon`** draws the app's
  icon in place of the kind's square; a node **`strong`** is bold, and its **`tag`** is drawn after its name.
- **`state`** may be a list: a class each, and `data-state` the list. A **`note`** is said after the name, never drawn.
- **`line: 'action'`** is a quiet line with its `keys`, told to `onAction` by Enter or a click, never opened, pinned or
  kept among the recents (`opens`); **`line: 'section'`** is a heading over its children with its count at the right.
- **`sideKeys: 'branches'`** leaves ← and → on a leaf to the page (`outlineKey`). **`cursor`** and **`onCursor`** keep
  the line with the keyboard outside, told as it moves by the keys, a click or the focus. The keyboard lands on the
  `current` thing while nothing else has had it (`cursorOf`). **`branchClick: 'toggle'`** opens and shuts a branch
  on a click on its line.

## Reasons

- One part keeps the keys, the drag, the lazy branches and the looks the same for both apps, and each new need is a
  small option over what exists.
- The tree's lines are worked out as data from the lines shown, so a filter, a lazy branch or a fold draws them right
  with nothing measured.
- The current step as the landing place is what a person walking a rail means by "where am I"; the first line was an
  accident of the order.

## Alternatives considered

- **A `StepRail` part beside `Outline`.** Two trees with two sets of keys and two drags, drifting apart.
- **The tree's lines in CSS from nested lists.** The outline draws a flat list for windowing and the drag; nesting it
  would undo both.
- **Action lines as buttons under the outline.** They would not be walked by the keys with the steps.

## Consequences

- An outline given a `current` lands the keyboard there, where it landed on the first line before.
- A line's `state` read by an app as a string may now be a list; `statesOf` reads either.
- `kind` stays the thing's kind (its square); what a line is, is `line`.

## Where it lives

- `src/core/outline.ts` (`statesOf`, `opens`, `cursorOf`, `outlineKey`, `guidesOf`), `src/preact/outline.tsx` (`head`,
  `focusOutlineSearch`, `icon`, `guides`, `fold: 'box'`, `sideKeys`, `cursor`, `onCursor`, `branchClick`, `onAction`),
  `src/preact/glyphs.tsx`, `src/styles/outline.css`; `test/outline.test.ts`, `test/outlines.mjs` (the shots
  `outline-workspace` and `outline-rail`); `demo/outlines.tsx`.
