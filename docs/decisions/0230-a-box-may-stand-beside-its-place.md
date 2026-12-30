# 0230: A box in a graph may stand beside its place, and a picture may have a size of its own

## Status

accepted

## Date

2026-12-30

## Context

A box stood on its place (0222), so on a line of events it covered the line it belonged to, and every picture in a graph
had one size (0227). The timeline project asked to set its events above and below the line, each keeping its exact point,
with smaller pictures for a quieter row.

## Decision

`GraphNode.beside={{ x, y }}` is how far the box's middle stands from the thing's place, in pixels on the screen, the
same at every zoom, held to 240 px each way. Where the box then stands clear of the place, the place keeps a dot in the
kind's colour with a 1 px stem to the box. The dot of a thing that says `beside` is 5 px in radius at every zoom and with
any number of links, also while it has no room to be a box. Dot and box are one thing to press and point at. Lines between things go from
dot to dot.

`GraphPicture.size={{ width, height }}` is that picture's own size, within the limits of `pictureSize`; a side not said
is the graph's.

A graph that says neither is drawn as it was.

## Reasons

- **The app says the distance.** What belongs above or below, and how far, is its own; the kit finds nothing by itself
  and knows nothing of what the places mean.
- **In pixels.** Boxes are one size at every zoom, so the room between a box and its point is too.
- **Lines end at the dot.** The dot is the thing's place, and a line says something about the things, not about where
  their labels had room. Lines to the boxes would cross the stems and other boxes, and would turn as boxes change sides.
- **One size for the dot.** A dot that shrinks with the zoom is lost while its box is not; one that grows with its links
  changes as lines are switched on and off.
- **240 px at most.** Half of the largest box is 160 px, so a box reaches no further than the 400 px round the stage that
  an app is told to hand over.
- **Pictures kept by their pixels.** With sizes of their own, a count of pictures says nothing of what they hold.

## Alternatives considered

- **An offset the kit finds.** It would move boxes as others come and go, and no app asked for it.
- **A distance in the units of the places.** The stem would grow with a zoom in, and the box leave the stage.

## Consequences

- A box may cover another thing's dot, and a title or a line may pass through a stem: the app says the distances. Boxes
  still cover none of one another.
- The arrows still go by the places, not by where the boxes stand.
- The stem is not pressed. In three dimensions, with squares or dots, and for a thing that stands for many, `beside`
  does nothing.
- Curved lines are not part of this.

## Where it lives

`besidePlace` in `src/core/graphboxes.ts`, the fit in `src/core/graph.ts` and `graphsight.ts`, the drawing in
`src/preact/graphpaint.ts`; `test/graphbeside.mjs` and the graph tests.
