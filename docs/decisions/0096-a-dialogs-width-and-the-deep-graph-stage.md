# 0096: A dialog's width the app sets, and the 3D graph stage as Mythwright's

## Status

accepted

## Date

2026-12-13

## Context

Moving Mythwright's client onto the kit, its worker found two differences (gaps 97 and 98). Mythwright's "Add a
council" dialog is 600 px wide; the kit's dialogs come in three sizes (400, 520, 860 px) and nothing else. Its 3D graph
differed from Mythwright's four ways: a darker ground than the stage's, titles over the dots where Mythwright's stand
under them, the painter's rung and tier said in the top right corner, and no mark at the right of the foot.

## Decision

- **A dialog takes `width`** in pixels from the app, beside its `size`, kept within the window as every size is.
- **A three surface may draw on nothing** (`seeThrough`): its element's ground shows through. The graph's painter draws
  so, and its colours that fade into the ground still read the look's.
- **A three surface may keep its badge to itself** (`badge: false`): the element is there, hidden, with its rung for
  checks; the graph's painter says nothing in its corner.
- **The graph's titles in 3D stand where its flat titles do** (`titles`), told to the painter through its view.
- **A boxed graph stage takes the app's `mark`** at the right of its foot, quiet.

## Reasons

- A width is what Mythwright's forms say; a fourth size would only fit this one.
- The scene's background passed through the renderer's tone mapping and came out darker than the colour asked for;
  showing the stage's own ground is exact on every rung, and the flat and deep stages then share one pixel.
- The badge helps a scene of the kit's say what drew it; on a graph Mythwright says nothing, and a check still reads it.

## Alternatives considered

- **A `wide` size.** It would fix one number the app should choose.
- **Correcting the background's colour for the tone mapping.** It would hold for one mapping and drift with another.

## Consequences

- A graph's 3D canvas is transparent: what is under it must be the stage's ground (a boxed stage's is).
- An app that relied on the badge on a graph's stage reads its `data-path` from the hidden element.

## Where it lives

`src/preact/dialog.tsx`, `src/core/dialog.ts`; `src/three/surface.ts`, `src/three/graph.ts`, `src/core/graph.ts`,
`src/preact/graph.tsx`, `src/styles/graph.css`; `demo/trials.tsx`, `demo/atlas.tsx`; `test/trials.mjs`, `test/atlas.mjs`.
