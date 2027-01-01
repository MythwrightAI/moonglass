# 0212: A stage of keyed marks

## Status

accepted

## Date

2026-12-19

## Context

An app using 0124 has to write a painter even for a queue of circles.

## Decision

SceneView and the scene stage take the same plain list. Keys are unique. Centres use
a 1000 by 600 field fitted uniformly into the room. Sizes are diameters or widths.
Links name their ends and dots name a link and a fraction along it. The model owns
that fraction. The pure core matches keys and interpolates from the last picture
to the next, fading arrivals and departures. A changed effect or a new mark can
play one gesture. The settled picture depends only on the destination list.

## Reasons

A replay can seek without a clock. Another painter can use the data unchanged.

## Alternatives considered

- A free running particle clock would move a paused simulation and prevent rest.

## Consequences

The canvas repaints only in app frames until settled. Flat and calm skip movement.
The keyboard walks the list in order. Keep labels apart even at the 12 px minimum.
A mark can be found where it is while the scene plays.

## Where it lives

src/core/scene.ts, src/preact/scene.tsx, src/core/simstage.ts and test/scenes.mjs.
