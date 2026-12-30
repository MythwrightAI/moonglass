# 0223: A box in a graph may hold a picture, played once in the chosen one

## Status

proposed

## Date

2026-12-30

## Context

A thing in a graph had only words and a colour. `SceneView` (0212) draws moving shapes, but on a canvas of its own with
two observers and a Tab stop, one list of marks at a time and a glide of 180 ms: it cannot stand in hundreds of boxes,
it plays nothing by itself and it is too quick to follow (moonglass-418).

## Decision

- **A thing may have a picture** (`GraphNode.picture`): steps, each the scene's marks with how long the glide into it
  takes, how it goes and how long it then stands (600 ms, `in-out` and 250 ms where not said), and a label.
- **The data and the painter are the scene's** (`Mark`, `paintScene`). Playing is pure: `played` says what the steps
  show a time after they began.
- **It stands in every box as its last step**, painted once into a small canvas of its own and laid down from there.
- **Only the chosen one plays**, once, after the choice has stood for 150 ms; pressed again, again. With reduced or
  calm motion or the flat tier, never.
- **A scene glides as the app says** (`SceneView glide`, `eased`), and **may be a picture alone** (`still`).

## Reasons

- One moving thing is followed; many are not.
- One painter of shapes: a picture looks the same in a box and on a stage of its own.
- A step says its own time, since a slow change and a quick one stand in one picture.

## Alternatives considered

- **A `SceneView` over each box.** Hundreds of canvases, observers and Tab stops, moved at each pan.
- **Painting the shapes into the graph's canvas.** The painter clears its whole canvas and sets its own transform, and
  hundreds of pictures would be painted at every frame of a pan.
- **One time for every step.** Too little to say for a story of unlike steps.

## Consequences

- A box with a picture is at least 160 px wide and 96 px taller, so fewer things have room to be boxes.
- A picture is for shapes: its words stay at 12 px and soon cover them.
- At most six new still pictures are painted in a frame; the box's ground stands there meanwhile. The 200 lately seen are
  kept (more only where more are in sight at once), 61 kB each at a pixel ratio of 1 and 246 kB at 2.

## Where it lives

`src/core/scene.ts`, `src/core/graphboxes.ts`, `src/preact/graphpictures.ts`, `src/preact/scene.tsx`;
`test/scene.test.ts`, `test/graphplaces.mjs`, `test/scenes.mjs`; [docs/parts.md](../parts.md).
