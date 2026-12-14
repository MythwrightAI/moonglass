# 0139: A path of steps

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's Stages draw where a card has been, where it is and where it is expected to go: boxes down a line joined by
arrows, past solid, now marked, ahead dashed, the condition of each turn on the line, steps off the line (while it asks,
on a failure) beside the box they leave or under it where the width is narrow, each box a tab that opens what happened
there. The kit's `StepRow` (0085) is a row of a run's steps lit by state, with no branches, no words on its arrows and no
place for what a step opens. The client's `docs/parity.md` lists it as gap 169; there the path is a list.

## Decision

- **`PathSteps`**: a path drawn from plain values (`PathStep`: title, tense, how long, the lines under it, a mark in a
  tone, the words into it, its branches), its boxes HTML over an SVG of the lines, one list of tabs; the chosen step opens
  the app's `opened`, under the drawing or in place under the step where narrow.
- **`layPath`** in the core lays it out to a width, pure and tested: Mythwright's measures (44 px boxes, 13 more for a
  line said, 52% of the width at most 260 for the line's boxes, branches beside in what is left or under 22 px in below
  440 px, the line 18 px between boxes and taller by its words).

## Reasons

- A path is not a run: its steps have a tense, not a state, and it says where things are expected to go and on what.
  Widening `StepRow` would give a run's row branches and words it has no use for.
- The boxes are HTML so their words are cut by the browser where they do not fit, and measured as text; the lines stay
  SVG, as only they need curves and dashes.

## Alternatives considered

- **`RunGraph` with a path's look.** It is a zoomable canvas laid out by needs or times, for runs of many steps; a path
  is read down a narrow column without zooming.
- **All SVG, as Mythwright draws it.** The words would have to be fitted by guessing letters' widths, as Mythwright's
  are; HTML fits them exactly.

## Consequences

- What each step opens, how long a step took and when a path is read again are the app's; the kit draws and listens.

## Where it lives

`src/core/stepspath.ts`, `src/preact/stepspath.tsx`, `src/styles/stepspath.css`; `test/stepspath.test.ts`,
`test/pathsteps.mjs`; the demo's Reading.
