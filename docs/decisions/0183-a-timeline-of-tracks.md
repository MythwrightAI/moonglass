# 0183: A timeline of tracks

## Status

accepted

## Date

2026-12-15

## Context

Three fresh agents asked for one in their own words: "tracks and clips on a time line", "mark a stretch of time", "a timeline
of lanes with coloured spans and a playhead". Nothing in the list did it, and one of them drew its own. The video template
had a whole one, its edits already plain functions, that nobody could use but the template (moonglass-165).

## Decision

- **`TimelineView` is the video template's timeline made a part**, and the template is now one use of it: its clips' strips
  and waves are what it draws in a span, its Show and Lock what it puts in a track's head.
- **What stands on a track is a `Span`**: an id, a track, a start, a duration, a name, one of the look's eight colours. A
  video editor's `Clip` is a span cut from a source, which a trim cannot pass. The edits take either.
- **What is counted is the app's**: `fps` says how many steps a second has, and `says` how a time is written. With 1, whole
  steps are counted and no mark stands between two.
- **With no `onChange` it is only looked at.** Each edit is told once, as it is let go, with what it was in a word or two.
- **A stretch is marked on the ruler** with Shift and a drag, or by I and O at the playhead.
- **Past 300 spans only those in sight are drawn.**

## Reasons

- The edits were the hard part, and had their tests.
- One part used by the template is checked by the template's own checks as well.

## Alternatives considered

- **A canvas for the spans.** It would hold more, and lose what an app draws in one (a thumbnail, words in its type). Two
  thousand in sight at once are drawn fast enough as elements.
- **One part to look at a run and another to edit.** The same drawing twice, for one option.
- **Keyframes and curves in it.** Another thing on a track, with another edit. Asked for once so far.

## Consequences

- The spans are said to a screen reader one at a time, as each is chosen: Page Up and Page Down go from one to the next.
- A press goes to the timeline and not to what is drawn in a span: an app's button there would not be pressed. What is
  under the pointer is told by `onPoint`.

## Where it lives

`src/preact/timeline.tsx`, `src/core/timeline.ts`, `src/styles/timeline.css`, `src/templates/video/timeline.tsx`,
`demo/timelines.tsx`; `test/timeline.test.ts`, `test/timeline.mjs` with the shot `timeline`, `test/templates.mjs`.
