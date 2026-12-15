# 0167: Snow and rain

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on ArgoFab's front screen with the flowers backdrop: "can we also add a snowfall animation as
well as rain animation?" (moonglass-118.) The layer (0010) takes any scene of its shape, with a pure model and a
painter for each rung; bubbles and flowers (0015) were the two.

## Decision

- **Two more scenes**, `snow()` and `rain()`, each a pure model in `src/core/` (`SnowField`, `RainField`) and the same
  three painters (`src/backdrop/weather/`: WebGPU, WebGL2 and the 2D canvas), which draw sprites of four shapes: a soft
  disc, a six-armed crystal, a streak and half a ring.
- **Snow**: flakes of a few sizes at three depths, the far ones smaller, slower and fainter, swaying as they drift on a
  wind that changes every few seconds (`Gusts`) and turning as they fall; the nearest drawn as crystals and a little
  soft, at full only.
- **Rain**: thin streaks at the wind's slant, the near ones faster, longer and clearer and the far ones fainter, quiet
  rather than stormy; a near drop that reaches the window's foot breaks into a small splash that spreads and fades.
- **Both pass behind what is read**, veiled there as the petals are (0166), so neither gathers at an edge.
- **Their ink is the look's**: light over a dark ground, a deep slate over a light one (`inkOver`).
- **The layer's manners hold**: flat draws none, the reduced tier fewer and none soft, reduced motion none at all, and
  a hidden tab or a window left rests them. A flake is read out by the inspector (0016) as a bubble is.
- **The demo** offers both in its scene picker and Settings (`?scene=snow`, `?scene=rain`, `?ground=`).

## Reasons

- The owner's words, and the layer made for more scenes than two.
- One sprite painter for both keeps each rung's code small and alike.
- Behind and veiled, not kept off: what falls past content in a window does not turn aside.

## Alternatives considered

- **A painter of each scene's own.** The shapes are few and simple; two painters a rung would say the same twice.
- **Snow kept off the content as the bubbles are.** It would gather at the content's edges, which 0166 took away
  from the petals.
- **Rain at a storm's pace.** The owner asked for it quiet.

## Consequences

- `inspect` reads flakes and not raindrops: a streak is too thin and quick to hold the reticle on.
- The scenes' costs are measured beside the flowers' on each rung (`test/weather.mjs`).

## Where it lives

`src/core/weather.ts`, `src/core/snow.ts`, `src/core/rain.ts`, `src/backdrop/weather/`, `src/backdrop/index.ts`,
`demo/bubbles/main.tsx`; `test/weather.test.ts` and `test/weather.mjs` with the shots `weather-snow`, `weather-rain` and
`weather-snow-light`.
