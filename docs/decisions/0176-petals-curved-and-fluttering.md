# 0176: Petals curved in three dimensions, fluttering

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, of the flowers behind ArgoFab's chat: "these flowers kind of just look like confetti, can we
improve that?" (moonglass-134). They did because each petal was one flat quad with a petal painted on it: turned, its
outline was a diamond, and edge-on a straight line. They tumbled freely on every axis, were strewn evenly over the page,
and all had one outline, in three sets of colours. How they pass behind what is read (0166) was right and stands.

## Decision

- **A petal is a small curved mesh** (`src/core/petalmesh.ts`): a closed outline, its surface cupped across and along,
  its tip curled back and its edge lightly waved, each a little different by its seed. Turned any way it shows its curve;
  a test holds each outline to a least width at any turn.
- **Where it folds over itself its edge fades over a pixel**, as its outline does: the edges between a triangle facing the
  eye and one facing away are found as it is turned, and each is given a faint strip, so no rung needs to smooth edges.
- **An end never hangs as a thread**: the bend eases off towards its tip and its base, and an end seen from its side
  dissolves.
- **The core turns, lights and lays it out as triangles**, and each rung draws the same ones: WebGPU and WebGL2 by a
  shader that only places them, the 2D canvas by hand (`raster.ts`), only where a petal is. The light is soft over the
  bend, comes through a petal lit from behind, and its shade is a deeper petal, never grey.
- **It flutters** (`flutterOf`, `flutterAt`): it swings from side to side, tilting into each swing, slowing at its ends;
  a few spiral, and a turn right over is rare.
- **They come gathered**: a breeze brings three to seven together, then a gap. Fewer and larger than before, with at most
  three large ones close to the eye, never begun beside each other. Far ones and close ones are out of focus, as a lens leaves them: laid several times,
  faintly, over a disc (`outOfFocus`), and the close ones bent less and turned quickly through their thin side.
- **Outlines of their own**: the cherry's broad petal with its shallow notch; a beech, a maple and a ginkgo leaf for
  autumn; a violet's, a buttercup's, a cornflower's, a daisy's and a cosmos's petal for wildflowers.
- **A whole blossom** is five of the same petals round its stamens, lifted as a cup until it opens. Autumn has none.

## Reasons

- What made them paper was the flat quad; no painting on it could show a bend from the side.
- A few thousand points a frame cost the script about a millisecond, so one picture made once, in the core, is
  cheaper to keep right than the same bend written in two shader languages and a canvas, and a test can measure it.

## Alternatives considered

- **The mesh bent in each rung's vertex shader.** Less script, but the shape and light written three times, and nothing
  to test it by but pictures.
- **Pictures of petals at many turns, copied.** Cheap, but a turn between two pictures jumps, and the light turns with
  the picture.
- **The three module.** A peer an app may not have, for a backdrop every app may.

## Consequences

- The instance layout the shaders read (`packPetals`) is gone; what a painter takes is `layPetals`.
- On the 2D canvas a petal costs by the pixel, so there it is drawn at no more than a pixel and a quarter a CSS pixel.
- The density asked for means fewer petals than before: one for each 50,000 square pixels, where it was 32,000.

## Where it lives

`src/core/petalmesh.ts`, `src/core/flowers.ts`, `src/backdrop/flowers/`; `test/flowers.test.ts` and `test/flowers.mjs`.
