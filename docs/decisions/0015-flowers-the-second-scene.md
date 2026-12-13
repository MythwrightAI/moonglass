# 0015: Flowers, the second backdrop scene

## Status

accepted

## Date

2026-12-12

## Context

The owner asked (2026-12-12): "did we make a flowers version?" [0010](0010-a-backdrop-layer-with-scenes-on-the-ladder.md)
made the backdrop a layer with scenes, bubbles the first and "a preset others can follow". This is the second, and
the test of that shape.

## Decision

- **`flowers({ palette, density, speed, wind, blossoms, keepClear, clearMargin, seed, ground })`**: petals and small
  blossoms drifting and tumbling down on the same curl flow round the page's content (0012), with a gentle fall, a
  steady wind and a sway; a blossom (12% by default) opens slowly as it falls; they come in at the top (and the upwind
  side) and fall out of the frame. Palettes: `cherry` (pale pinks and whites, the default), `autumn`, `wildflower`.
- **The model is pure** (`src/core/flowers.ts`): each petal's orientation a unit quaternion turned by a wandering
  angular velocity; the painters are handed its plane's two axes on the screen and its normal, so a petal turned
  edge-on is a sliver, as one is.
- **Painters for every rung**, shapes procedural and nothing fetched: on WebGPU a petal is cupped, lighter at its tip,
  veined faintly, lit on the face towards the light and glowing through, warmer and fuller, where the light is behind
  it, its edge brightening edge-on; WebGL2 the same more simply; the 2D canvas flat soft shapes in each plane. The
  ground is the bubbles' own.
- **The same manners and the same rule for the content**: full, reduced (0.55 of them, slower tumbling), flat off,
  calm near still; never in the room kept round the content, born outside it, eased out or faded when it moves.
- **The demo picks the scene**: `/flowers/` and a scene picker on the bubbles page, with palette and wind.

## Reasons

- The owner's ask; and a second scene proves the layer's shape (a pure model, a painter per rung, the manners, the
  obstacles) carries another kind of thing without changing the layer.

## Alternatives considered

- **Sprites from images.** Something to fetch or ship, and flat; procedural petals are a few lines of shader and turn
  in three dimensions.
- **Petals as a variant of the bubbles' model.** Their motion (falling, tumbling, opening) and their drawing share
  nothing but the flow; a model of their own keeps each simple.

## Consequences

- The flow round the content (`flow.ts`) and its keeping-out are shared by two models now; a third scene uses them too.
- `test/flowers.test.ts` holds the count, the palettes, the quaternion, falling and tumbling, blossoms opening, the
  content never entered, and the tiers; `test/flowers.mjs` the rungs, the content, the tiers and the picker.

## Where it lives

- `src/core/flowers.ts`; `src/backdrop/flowers/` (`index.ts`, `shaders.ts`, `webgpu.ts`, `webgl2.ts`, `canvas2d.ts`).
- `demo/bubbles/main.tsx` (the picker), `demo/flowers/index.html`; `test/flowers.test.ts`, `test/flowers.mjs`,
  `docs/shots/flowers-*.png`.
