# 0197: Several lines of an outline chosen at once, and moved together

## Status

proposed

## Date

2026-12-22

## Context

An outline moved one line at a time (0044): a person moving eight lessons of a course to another place dragged or pressed
Alt and an arrow eight times, and an app could act on only one thing from a line's menu. A table chooses rows as a file list
does (0034), but its rules are by a row's place, and an outline's lines come and go as branches open and things move.

## Decision

- **Off unless the app asks**: `Outline`'s `several` (true, or `called`, `space` and `menu`). Without it nothing changes.
- **Chosen as a file manager chooses**: a plain press chooses one alone, as before; Ctrl or Cmd and a press adds or takes
  away one; Shift and a press chooses the lines between the last chosen and this one in the order they are drawn, Ctrl and
  Shift adding them. Shift and ↑ or ↓ grows or shrinks the choice from the line with the keyboard; Ctrl and ↑ or ↓ moves the
  keyboard keeping the choice; Ctrl+Space (Space too with `space`) toggles the line with the keyboard; Ctrl+A chooses every
  line drawn; Esc lets the choice go, and Esc again does what it did. An action line or a loading line is never chosen.
- **A choice of one is the line with the keyboard**, following the arrows and drawn as it always was; a choice of several
  stays as the arrows move. Lines chosen stand on the look's second grey, never the accent, each `aria-selected`, the tree
  `aria-multiselectable`.
- **Kept by the lines' ids**, laid on the tree as it stands each time it is drawn (`keptChoice`): a line gone is no longer
  chosen, and the order is the drawn order.
- **Moved together**: a drag of a chosen line carries every one, its ghost saying how many in the app's words ("3
  lessons"); Alt and an arrow move them as one block. What is inside another chosen goes with it. The source's
  `moveSeveral(ids, parent, index)` is asked once and answers yes or a sentence, as `move` is. Without it, one at a time.
- **The app is told the choice** as it changes (`onChosen`), and a chosen line opens `several.menu` for the whole choice
  where the app names one, its context the ids (`choiceOfContext`).
- **The keys are commands** of the `outline` context, bound in the built-in layer and rebound in a person's own, as a
  table's are; the outline resolves them itself through the app's bindings where it is given `app`.
- The rules are pure in `src/core/outlinechoice.ts`; the binding draws and listens.

## Reasons

- The file manager's way is the one a person already knows, and the table's (0034) is the same.
- Ids, not places: the tree changes under a choice as branches fold and things move, and a choice by place would pass to the
  lines that came into the places.
- One call for several moves lets a server move them in one change and refuse them in one sentence.

## Alternatives considered

- **The table's picking (`picking.ts`) as it is.** Its choice is by a row's place, with what each is known by beside it; an
  outline's lines are known by their ids already, and its ranges run over the lines drawn, not a count of rows.
- **A box to tick on every line.** It takes room from every outline; the keys and presses ask none.
- **Moving several as one call of `move` each.** The places shift under each move, and a refusal halfway leaves half moved.
- **Plain arrows letting a choice of several go**, as some file managers do. Ctrl+Space would then have nothing to add to by
  the keys alone.

## Consequences

- An app gives `several`, `onChosen` and `moveSeveral`, and `app` for its keys to be listed and rebound.
- Lines chosen apart are gathered where Alt and an arrow move them, after the nearest line not chosen.
- `test/outlinechoice.test.ts` holds the rules; `test/outlineseveral.mjs` checks the demo's Lessons, with the shot
  `outline-several`.

## Where it lives

`src/core/outlinechoice.ts`, `moveSeveral` in `src/core/outline.ts`, `src/preact/outline.tsx`, `src/styles/outline.css`;
`demo/lessons.tsx`; `test/outlinechoice.test.ts`, `test/outlineseveral.mjs`.
