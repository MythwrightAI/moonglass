# 0237: Picking on any stage is one part laid over it, not one more stage

## Status

accepted

## Date

2026-12-31

## Context

An app draws stages of its own: a canvas, an SVG, a `SceneView` (0212), a three.js scene. Somebody should be able to
press a thing on one, carry it and pull it larger, also while it plays. The slate for sketching picks only its own still
shapes, `FrameCanvas` only frames of the app's HTML (0192), and a scene cannot be pressed at all. The card moonglass-448.

## Decision

Picking is a part that is laid over a stage and draws only the outline, the handles and the guides (`StagePicks`). It
draws nothing of the stage and keeps nothing of it: it asks the app what is there now, each thing a box in the field's
units that may be turned, and tells the app what was chosen, carried or pulled, which the app answers as `FrameCanvas`
is answered.

Its rules are pure, in `src/core/stagepicks.ts`, over the board's (`src/core/frameboard.ts`) and the snapping (0107),
so that nothing is written twice. A turned thing snaps by the upright box round it and is not pulled larger. A
`SceneView` says where its marks are as they were last drawn, so that the part can lie over it.

## Reasons

An app keeps the painter it has, whatever draws it, and gets the hand, the finger and the keys that the other surfaces
of the kit have. Asking what is there at the moment of the press needs nothing said of time: a thing in motion is found
where it is drawn.

## Alternatives considered

- **One more stage of the kit's own, with shapes that can be moved.** An app would have to say its picture again as the
  kit's shapes, and a canvas or a three.js scene of its own could not be said so at all.
- **Picking built into `SceneView`.** It would serve one of the stages, and each other app would still write its own.
- **The part told the things as a list when they change.** A stage that plays would have to tell it every frame.

## Consequences

- The part knows only boxes: a thing a box says too much of answers by `distance`, how far a point is from it.
- A move goes by whole steps of the field, 1 unit where the app says none.
- What was let go is held until the app answers and no longer, since a thing in motion never stands where it was told.
- The marks are drawn in the part's own pixels, not on a plane scaled by the field, which would have lines a browser
  rounds away in a field of small numbers.
- A finger that begins on a thing carries it and one that begins on the ground scrolls the page. CSS cannot tell the two
  apart, so the scroll is stopped at the touch's own event, once the press is known to have taken a thing.
- Not in it: turning by hand, zoom and pan of its own, groups, paths edited by their points, what a move means in time.

## Where it lives

`src/core/stagepicks.ts` (`test/stagepicks.test.ts`), `src/core/scene.ts` (`placesOf`, `test/scene.test.ts`),
`src/preact/canvasmarks.tsx`, `src/preact/stagepicks.tsx`, `src/styles/stagepicks.css`, `docs/parts.md`, the demo's
Stage (`demo/stage.tsx`) and `test/stagepicks.mjs` with the shot `stage-picks`.
