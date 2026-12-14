# 0088: A graph drawn as Mythwright's, and in three dimensions through a painter the app hands it

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client is to be drawn by moon glass and look as it did (gap 65). Its graph has the page's own head on one
row, a boxed stage with a status line, round dots sized by their links with titles under them, a tight layout, and a
switch to three dimensions. `GraphCanvas` (0032, 0035) drew its own tools, small squares with labels beside them, a
wide layout, and nothing in three dimensions. The three module (`src/three`) is optional: nothing outside it may
import three.

## Decision

- **Options, the usual kept**: `tools`, `words`, `hidden`, `look="boxed"` with `status`, `marks="dots"`,
  `titles="under"` and `forces`. With none given it draws as before, and lays out to the same places to the last bit.
- **The forces are the kit's argument**: `graphLayoutKit(forces)` keeps every constant in its own body, so a worker made
  from its text still runs alone; the worker is sent the forces with each graph to lay out.
- **Three dimensions are a second step of the same kit** (`dims` 3, `z` on each place), laid out in the worker the same
  way. **They are drawn by a painter the app hands over** (`deep`, a promise of a `GraphDeep`): the three module offers
  `graphIn3d`, so an app that never asks for 3D loads no three. `GraphCanvas` keeps what is shown and chosen and the
  keys; the painter draws and says where each thing is seen.

## Reasons

- An app matching another's graph needs the look and the layout, not a graph of its own: options keep one graph part.
- A painter handed in by the app keeps three out of the core and out of every bundle that does not ask for it, as the
  demo's line in 3D is.
- The arrows go by where things are seen, so they work the same flat or turned.

## Alternatives considered

- **A second graph part for Mythwright's look.** Two parts to keep in step for the same rules.
- **`GraphCanvas` importing the three module itself.** Every app would bundle three, or a dynamic import the core
  names; the app knowing its own import is simpler.
- **Laying out flat and lifting it into 3D.** A graph laid flat seen turned is a flat sheet, not a graph in space.

## Consequences

- Titles in three dimensions are HTML over the scene and do not avoid one another, so only the few most linked are
  written (all of a graph of twelve or fewer), with the chosen.
- The boxed stage, its margin and its status line's corners are tokens (`graph-stage-margin`, `graph-status-shape`).

## Where it lives

- `src/core/graphkit.ts`, `src/core/graph.ts`, `src/core/graphrun.ts`, `src/preact/graph.tsx`,
  `src/preact/graphpaint.ts`, `src/three/graph.ts`, `src/styles/graph.css`; `test/graph.test.ts`, `test/atlas.mjs` (the
  shot `graph-atlas`); `demo/atlas.tsx` (Alt+Shift+A).
