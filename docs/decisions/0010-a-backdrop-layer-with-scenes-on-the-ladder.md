# 0010: A backdrop layer behind the page, with scenes drawn on the ladder, and bubbles the first

## Status

accepted

## Date

2026-12-12

## Context

The owner asked (2026-12-12) for something behind an editor's first screen: "what if I want a bunch of bubbles to just
start popping up behind the composer (like realistic bubbles) and swirling in and out of frame". The brief that came
with it: a general backdrop layer, not a one-off; bubbles as its first scene, a preset others can follow; realistic on
WebGPU (thin-film interference, a Fresnel rim, highlights, a little refraction), the same look with simpler maths on
WebGL2, soft and cheap on the 2D canvas; full, reduced and flat tiers, reduced motion near still; rest when the tab is
hidden or the window left; a frame rate capped at rest, since the owner budgets what a resting page costs.

[0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md) holds: moon glass's GPU work is built from `src/gpu`,
its shaders native here, drawn in the app's frame scheduler. This entry says how a layer behind the whole page fits it.

## Decision

- **A backdrop layer** (`src/backdrop/`): `mountBackdrop({ scene, frames, tier, calm, fps, restAfterBlur })` puts one
  canvas over the whole viewport as the body's first child, fixed, behind the content (`z-index: -1`, or the token
  `--mg-backdrop-z`), passed through by the pointer, and draws a scene on it. `<Backdrop scene={…} />` is the same in
  Preact. The device comes from `acquire`, so `?gpu=` forces its rung as for every canvas.
- **A scene is a preset with a pure model**: a name, its options, and `build(device)`, which makes an engine that
  resizes, steps, draws, takes new options in place, and reports itself. The model is plain TypeScript in `src/core/`
  with tests (`bubbles.ts`); a painter for each rung draws it (`src/backdrop/bubbles/`). Bubbles is the first scene;
  another is the same shape.
- **The rung chooses the form, the tier chooses how much.** The layer follows the page's tier (the root's `data-tier`,
  or the app's own) rather than capping it by its rung as a viewport does: the 2D canvas draws soft bubbles at full
  instead of going flat, since a backdrop's cheaper form is still worth drawing. Each rung is held to looking like
  bubbles (highlights and coloured rims over the ground), not to one pixel table, since the 2D form is meant to differ.
- **Manners, pure and tested** (`src/core/backdrop.ts`): full draws everything at 30 frames a second; reduced draws
  0.55 of the bubbles at half the speed and 24 frames, nothing popping, at 0.6 of the pixels; flat is off (hidden, no
  frame asked for, no device acquired until it is needed); calm motion (reduced motion asked of the system, or
  `data-motion="calm"`) runs the scene's time at 1.5% and draws 4 frames a second, near still. It rests while the tab is
  hidden and after 15 seconds without the keyboard. An app may cap the rate lower (`fps`), never higher.
- **It draws in the app's frames**: each frame is asked of the frame scheduler (the app's, or one of its own where
  none is given) when the next is due, by a timer at the cap's interval, so a 30-frame cap asks for 30 frames, not 60
  frames with half skipped.
- **The bubbles' look**, written here: per wavelength, the two beams reflected from a film's faces add or cancel by
  the path between them (eight wavelengths summed to a colour on WebGPU, three on WebGL2); the film's thickness swirls
  (noise turned faster inside than at the rim) and drains downwards; Schlick's Fresnel for water leaves the face clear
  and the rim coloured; a window's highlight and a small one opposite; the ground mirrored and bent a little at the
  rim. The ground (the page's colour with a soft light) is drawn into a target by the shared full-screen pass, so the
  bubbles can bend it; the bubbles are an instanced pipeline of the rung's own (`raw`).
- **The page's content keeps its place clear where it asks** (`keepClear`): bubbles behind a field fade to 40%, and
  new ones do not pop up there; the glass's own blur does the rest. Judged from screenshots: the blur alone left
  bright smudges of highlights behind the text.

## Reasons

- The owner's ask, and 0008's direction (primitives with ladders, native shaders, moon glass the visual layer).
- A layer and a scene apart means a second backdrop is a model and painters, not another layer; and a model in the
  core is tested in node, in milliseconds, without a browser.
- A background no one is looking at should cost nothing: hidden, away and flat draw nothing, and the cap halves what
  a 60-frame loop would cost.

## Alternatives considered

- **CSS-only bubbles (radial gradients on divs, animated).** No interference, no refraction, and every bubble a layer
  the compositor animates; the 2D rung already is the cheap form, with one canvas.
- **A three.js scene.** An engine for a few dozen quads, and three's loop to keep quiet (0004); the primitives do it
  with one pipeline.
- **A transparent canvas over the page's own background.** Nothing to bend behind a bubble; the ground drawn by the
  scene is what refraction reads, and it is the page's colour, so the page looks the same when the layer is off.
- **Capping the backdrop's tier by its rung (the 2D canvas flat), as a viewport does.** Leaves the 2D canvas with no
  bubbles at all, though its cheap form costs little.

## Consequences

- An app whose page paints an opaque background on `body` or a full-page element hides the layer; its background
  belongs on the root (`html`), as moon glass's own stylesheet puts it, or the layer is given `into` and a `z-index`.
- A full-viewport canvas that changes 30 times a second makes any glass over it (`backdrop-filter`) blur again each
  frame: on the machine the check runs on (SwiftShader, no GPU) the glass was about a third of the page's cost.
- `test/backdrop.mjs` checks every rung and the manners and prints what it costs; the figures are SwiftShader's, a
  processor standing in for a GPU, and are far above a real GPU's.

## Where it lives

- `src/core/backdrop.ts` (the manners), `src/core/bubbles.ts` (the bubbles' model); `test/backdrop.test.ts`.
- `src/backdrop/` (`layer.ts`, `scene.ts`, `bubbles/` with a painter for each rung and the WGSL and GLSL),
  `src/preact/backdrop.tsx`.
- The demo's bubbles page (`demo/bubbles/`, served at `/bubbles/`), `test/backdrop.mjs`, `docs/shots/backdrop-*.png`.
