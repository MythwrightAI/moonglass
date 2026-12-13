# 0053: An outline an app keeps: its open branches, its sections, and each line's mark, count and state

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab's left column is a tree of steps in groups. It folds a group once, at a moment of its own choosing (the build
approved), and then keeps the person's opening and shutting. It shows no Expand all, Pinned or Recents. Each line
carries a mark (✓, or the step's number), a count, and a state (done, now, in view, later), and a folded group shows
that the step now is inside it. moon glass's `Outline` (0044) kept its open branches to itself and always drew those
sections, and a line had only its name, kind and columns. So ArgoFab drew a column of its own.

## Decision

- `Outline` takes `expanded` and `onExpanded`. Given `expanded`, the app keeps which branches are open; the outline asks
  it through `onExpanded` and shows what it is given. Without it, the outline keeps its own, told through `onExpanded`
  all the same. (`onOpen` already means opening a thing, so the names are `expanded` and `onExpanded`.)
- `show` leaves out the tools (Expand all, Collapse all), Pinned or Recents; each is shown by default.
- An `OutlineNode` has `mark`, `count` and `state`; the line gets `is-<state>` and `data-state`.
- `current` names the current thing (`aria-current`), else the first line whose state is `now`. A folded branch
  holding it shows a dot, said as "The current one is inside".
- Pure: `currentOf`, `holding`, `foldedHolding`, `toggled`.

## Reasons

- Who keeps what is open is the app's to say: an app that folds at a moment of its own needs to hold the state.
- A column of steps and a page tree are one part with different sections shown; two parts would drift apart.
- States are the app's words, so the line carries them as a class and the style sheet draws the kit's four.

## Alternatives considered

- **An imperative `fold(id)` on a handle.** The app would still not hold the state it must keep for the session.
- **A second part for step lists.** The keys, drags, columns and buttons would be written twice.

## Consequences

- Nothing changes for an outline that gives none of the new props: it draws as in 0.28.0 (`test/outline.mjs`).
- `test/steps.mjs` holds the kept mode on the demo's Steps (Alt+Y), with the shot `steps-outline`.

## Where it lives

- `src/core/outline.ts`, `test/outline.test.ts`; `src/preact/outline.tsx`, `src/styles/outline.css`.
- `demo/steps.tsx`; `test/steps.mjs`.
