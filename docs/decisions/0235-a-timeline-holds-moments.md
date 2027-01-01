# 0235: A timeline holds moments beside its spans

## Status

accepted

## Date

2026-12-31

## Context

A timeline held only what lasts, the shortest one step long (0183). A mark, a cue or a point where something changes
happens at one time; drawn as a very short span it takes up room, cannot share its place with a span and looks like
something that lasts. The card moonglass-449. 0183 stands as it is: it left out keyframes and curves, and a moment is
neither, having no value and no curve to the next.

## Decision

`Timeline` may hold `moments`: an id (no span's), a track, a time, a name, a tone, and the span it belongs to, if any.
Several may stand at one time. A line without them comes out of every edit without them.

**What belongs.** A moment that names a span is part of it: it stands on the span's track, from its start to its end,
both included. A span that is named and not there counts as none.

**What each edit does.** No edit but taking away loses a moment.

| Edit | Moments that belong to the span | Free moments |
|---|---|---|
| Move, free | Go with it, to another track too | Stay |
| Move, ripple | Go with it; those of the spans that shift go with theirs | Move as the spans after them do; on its own track with no other span moved, stay |
| Trim, free | Stay at their time; one the edge passes over goes to the edge | Stay |
| Trim, ripple, end | As free: held inside | After what closes or opens, move with it; in what closes, go to the new end |
| Trim, ripple, start | Move up with what is in the span, held at its start | The same stretch of the track closes or opens at the span's start |
| Split | Go to the half they lie in, one right at the cut to the second | Stay |
| Take away | Go with it | Stay; with ripple, move up, one under the span to where it began |
| Insert, ripple | Those of the spans that shift go with theirs | From where it goes in, move along |

A ripple move on a span's own track that leaves every other span of the track where it started moves no free moment:
nothing has closed up or made room, and each press of an arrow would otherwise throw the moments under the span about.

A locked track takes and gives no moment, and a moment goes only to a track of its own kind. A span on a locked track
cannot leave it either.

**Drawn and worked** (`TimelineView`). A diamond over the spans at its time, in its tone, else its span's, else its
track's, edged in the text's colour so that it reads on the lane and on a span in every look; or what the app draws.
Those within a few pixels stand beside each other, the chosen on top. A press takes a moment before a span's edge, and an
edge before its middle; under a finger its reach is 44 px where nothing else is nearer. It is dragged, snapped and moved
by the keys as a span is.

## Reasons

A span dragged would leave behind what is said of it (decided by claude-code: a moment may belong to a span from the
start). A drag is worked out from the line before it, so an edge dragged back gives the moments back where they were.

## Alternatives considered

- **Moments that belong to nothing.** Every span dragged would leave its moments behind.
- **A moment as a span of no length.** Spans never overlap and are one step at the least; every edit would have to ask
  which of the two it has.
- **Taking away what a trim passes over.** A drag would lose them.
- **One drag for the border between two spans.** Left out; not needed for moments.

## Consequences

- Moments held at an edge by a trim that is then let go stay there: a later, separate drag does not give them back.
- The id of a span made by a split or an insert passes over what moments are called and what they name.
- Very many moments closer together than a diamond is wide overlap; zooming in parts them.

## Where it lives

`src/core/timeline.ts`, `src/preact/timeline.tsx`, `src/styles/timeline.css`, `demo/timelines.tsx`;
`test/timeline.test.ts`, `test/momentink.test.ts`, `test/timeline.mjs` with the shot `timeline-moments`.
