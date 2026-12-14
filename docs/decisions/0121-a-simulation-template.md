# 0121: A Simulation template, a player for a model of the simulation contract

## Status

accepted

## Date

2026-12-14

## Context

The owner decided on 2026-12-13 who owns what of a simulation (spec @-topics-1377, choice 8): the contract, headless
runs and publishing are the factory's; the player (transport, parameters, charts, a Simulation template) is moon
glass's; heavy compute is rocketfactory's; the model its author's. The contract is plain JavaScript a headless host
can run: `meta`, `init(params, seed)`, `step(state)` and `measures(state)`, plain values touching no clock, no screen and
no randomness but the seed. The kit had a transport (`TransportBar`), the host's messages (`bridgeSim`) and charts
(`Plot`), but no player of such a model. Card moonglass-17.

## Decision

- **The contract as types and pure rules in `core/simulation.ts`**: a run keeps its parameters, seed, state and the
  measures of every step; `stepped`, `seekRun` (a step back replays from the start), `replays` (what a check asks
  first), `paramsOf` and `paramRefusal` (a value that does not fit refused in a sentence), and `drawn`, a seeded random
  number a model carries in its state.
- **The fifth editor template, `simulation`**: a stage (the sample station's lane and bays, or the measures large for
  another model), the transport under it, the parameters and seed in the kit's `Inspector`, and the measures as figures
  over a `Plot`. A parameter or the seed changed begins the run again. Where a host's `word` is given, the page around
  it plays the run by its messages through `bridgeSim`.

## Reasons

- The same model runs headless for a sweep and here for a person, so what is reviewed is what was measured.
- Replaying from the start, rather than keeping every state, keeps a run's memory to its measures; the contract makes
  it exact.
- Each piece is a part the kit had, so the template is data plus parts as 0017 asks.

## Alternatives considered

- **Keeping every state for a step back.** A model's state may be large; its measures are small and replay is exact.
- **The model's own drawing on a canvas the player hands it.** The contract keeps the model off the screen; a stage
  the app hands in is a later step.

## Consequences

- A prototype's model is the sample station; an app hands its own model once the template takes one by code.
- A run's length bounds a seek, so a long run replays at most that many steps.

## Where it lives

`src/core/simulation.ts`, `src/core/simqueue.ts`, `src/templates/simulation/`; `test/simulation.test.ts`,
`test/simulation.mjs`, `test/sandboxed.mjs`, `test/templates.mjs` (the gallery); `docs/templates.md`.
