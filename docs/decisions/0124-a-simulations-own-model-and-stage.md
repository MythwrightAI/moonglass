# 0124: A simulation's own model and stage, handed in by code

## Status

accepted

## Date

2026-12-14

## Context

The Simulation template (0121) played only its sample station and named two later steps: an app handing in its own
model, and its own stage drawing. ArgoFab is where people make tools for their ideas, and the owner expects many of
them to be simulations and visual productions, so a prototype's model and picture are the app's own. A template's
options are JSON, which can carry neither a function nor a model. Card moonglass-37.

## Decision

- **`mountTemplate`'s `code`**: what an app hands a template beside its options, given to its parts as `kit.code`.
  `scripts/template.mjs --code module.ts` bundles a module's default export into the one file for a prototype.
- **The simulation takes `{ model, stage }`**, each checked first (`codeOf`, `modelProblems`, `stageProblems` in
  `core/simstage.ts` and `core/simulation.ts`): the meta read, then twelve steps from the defaults run twice; a step
  that changes its state, a measure that is no number, or a seed that plays otherwise is said, and the sample played.
- **A stage is `{ kind: '2d', draw }` or `{ kind: 'mounted', mount }`**: a 2D drawing on a canvas kept at the stage's
  size and pixel ratio, drawn in the app's frames only as the step, the size or the look changes, the look's colours
  handed to it (`SimLook`); a mounted stage told each state. `says(state)` puts it in words. A drawing that fails is
  said over the stage. The three module's `simIn3d` makes a mounted stage of a three scene.
- **A second sample, the wood** (`examples/simulation/`): a field of trees, fire and lightning, unlike the queue, on a
  2D stage and as a three scene, handed in as an app would.

## Reasons

- The contract stays as 0121 set it: the model pure and seeded, the stage reading a state and changing nothing, so a
  replay is exact and the same model runs headless.
- Checking a model as it comes says what is wrong in a sentence an agent can act on, rather than a page that breaks.
- Drawing only on a change keeps a paused run asking for no frame, as every surface of the kit.

## Alternatives considered

- **A model as text in the options.** Running text as code in the page is what the kit refuses everywhere.
- **The model drawing itself.** The contract keeps a model off the screen; a headless sweep has no canvas.
- **A stage of HTML the app returns.** A field of thousands of cells is a canvas's work; HTML stays the sample's.

## Consequences

- A stage is drawn for the app's own model only; when the model is refused, its stage is left out too.
- An exported prototype with a three stage carries three in its one file.

## Where it lives

`src/core/simstage.ts`, `src/core/simulation.ts`, `src/templates/simulation/stage.tsx`, `src/templates/kit.tsx`,
`src/templates/boot.ts`, `src/three/sim.ts`, `scripts/template.mjs`, `examples/simulation/`; `test/simcode.test.ts`,
`test/simwood.mjs`, `test/sandboxed.mjs`; `docs/templates.md`.
