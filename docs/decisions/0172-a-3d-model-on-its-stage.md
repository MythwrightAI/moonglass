# 0172: A 3D model on its stage

## Status

accepted

## Date

2026-12-15

## Context

mythwright-client's M8 waits on five parts the kit draws (moonglass-126); the last is a 3D model. Mythwright's client
reads a project's model file (glTF, STL and more) with three's loaders, draws it among the page's colours over a floor,
turned, zoomed and moved, with Reset view, Fit and Floor in a bar over it and a line saying how large it is and how many
triangles it has (`views/modelview.tsx`, `model/*`). The kit has a three module whose surface draws only while something
moves (`threeSurface`), and fetches and decodes nothing.

## Decision

- **`modelIn3d`** (the three module) takes a model the app has read into a three object and makes a `ModelShown`: the
  surface it is drawn on, with the camera rig every surface has (its keys and gestures, drawn only while something
  moves), a floor under it as Mythwright's, and the line `modelSizeSaid` says (its box and triangles, in its unit).
- **`ModelStage`** (the kit's parts, which never import three) draws Mythwright's stage round any `ModelShown`: a bar of
  Reset view, Fit and Floor (pressed while it shows) and the line; the room on the page's ground it is mounted in, sized as
  the room changes; 0 resets the view. With no model yet it says it is reading it, or why it cannot be drawn.
- The figures are pure (`src/core/model.ts`): the line, how far off a model is seen whole, its floor.

## Reasons

- The stage Mythwright's client draws, so the client draws M8's models with the kit's parts.
- What a file is and how it is decoded (Draco, KTX2, a file beside a glTF) is the app's, which fetches it.

## Alternatives considered

- **Loaders in the kit.** They would bring three's loaders and decoders into the kit, and the fetching of files it does
  not do.
- **The stage in the three module.** The kit's parts would then wait on three for a bar of buttons; the contract between
  them is a plain interface instead.

## Consequences

- An app that draws its model another way (its own renderer) hands `ModelStage` its own `ModelShown`.
- Previous and Next among several models, and Download, are the app's to put round the stage.

## Where it lives

`src/core/model.ts`, `src/three/model.ts`, `src/preact/modelstage.tsx`, `src/styles/modelstage.css`, the demo's Model
(`demo/model.tsx`); `test/model.test.ts` and `test/model.mjs` with the shot `model-stage`.
