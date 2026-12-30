# 0222: A graph may stand where the app puts it, as boxes of one size on the screen

## Status

proposed

## Date

2026-12-30

## Context

`GraphCanvas` (0035, 0088) laid every graph out by forces, drew a thing as a small square or a dot with one line of
words, and every link alike. An app where left and right mean something could not say so, and a thing could not be read
without choosing it (moonglass-416).

## Decision

- **Places are the app's where it says so** (`places="given"`, each thing's `at`): nothing is laid out, a thing with no
  finite place is not drawn, and the view is fitted once and then left where the person has it. It is an option, not
  guessed from the things, since a graph may begin with none.
- **A thing may be a box** (`marks="boxes"`): its title and second line, **of one size on the screen at every zoom**.
  In the source's order, each thing whose box covers none before it is a box, the rest are dots; the chosen one is
  always a box and comes first. It is worked out over all that are shown, so a pan changes nothing.
- **A box's size is worked out thing by thing** (`boxSize`), and the cover rule, the press, a line's end and the fit go
  by that size.
- **A line may be dashed and may have an arrowhead** at `to`, at the edge of what it points at.
- **The thing chosen may be the app's** (`chosen`), and the view glides to one it sets.
- **A line may be pressed** (`onPressLink`), by the pointer or by Shift and an arrow from the chosen thing.
- **A zoom may stretch across alone** (`zoom="across"`): the view keeps a scale down the stage of its own.

All are options of `GraphCanvas`; a graph that asks for none is drawn as before.

## Reasons

- A box is there to be read, so it keeps its size and gives way to a dot where there is no room.
- A part of its own would repeat the view, the keys, the filter and the lighting of the one there is.

## Alternatives considered

- **Boxes that shrink with the zoom.** Their words soon cannot be read.
- **A second graph part for given places.** The same part twice, and two to search for.
- **Moving boxes apart to make room.** It would change a place the app gave.

## Consequences

- Which things are boxes changes as one zooms.
- Lines are straight and may pass behind boxes. Everything is drawn, in sight or not.
- Three dimensions take a given place's `z` and draw neither boxes, dashes nor arrowheads.
- With given places and no `limits`, a fit and a zoom go out as far as the graph needs; a zoom out reaches what the
  whole is fitted at, however near the view is.
- A stage too small for the marks cuts them at its edges rather than shrink the graph to a point: the middles of the
  things are fitted. Such a fit is not kept; the graph is fitted again as the stage grows, until a fit with room has
  stood for 300 ms or a person has moved the view. A stage that pauses longer than that part way keeps that fit.
- A thing the app chooses moves the view only where its mark is not whole in the room no panel covers. Among boxes that
  room ends above the line at the stage's foot, which is there, unseen, with nothing chosen.

## Where it lives

`src/core/graph.ts`, `src/core/graphboxes.ts`, `src/preact/graph.tsx`, `src/preact/graphpaint.ts`;
`test/graph.test.ts`, `test/graphboxes.test.ts`, `test/graphplaces.mjs`; [docs/parts.md](../parts.md).
