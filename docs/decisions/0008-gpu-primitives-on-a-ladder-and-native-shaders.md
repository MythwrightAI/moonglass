# 0008: moon glass provides the visual layer: GPU primitives on a ladder, native shaders, and the tiers

## Status

accepted

## Date

2026-12-12

## Context

[0001](0001-the-look-degrades-on-purpose.md) decided the visual tiers and said the canvas (carmack-canvas), not moon
glass, falls back between graphics technologies, and that "moon glass never talks to WebGPU or WebGL itself". Round 2
(Darkroom's build, 2026-12-11) had already put a ladder in the kit (`src/canvas/ladder.ts`: an app's renderers tried
from WebGPU down, `?path=` to force a rung) without an entry saying so, and Darkroom and Motorworks each wrote their
own WebGPU and WebGL2 code beside it. The owner said (2026-12-12):

- "Think of moonglass like zig, we provide primitives for designing the canvas engine and are semi opinionated but
  also produce nice ladders like the webgl webgpu".
- "Dont resuse darkrooms shaders. I think if we do want shaders we should make them native in moonglass".
- "Moonglass provides the visual layer for everything."

This entry supersedes 0001: what 0001 decided of the tiers holds as it was written and is restated here; its clause
that moon glass never talks to WebGPU or WebGL is reversed.

## Decision

- **The tiers stand as 0001 decided them.** Every component declares *full*, *reduced* and *flat*; moon glass picks
  the tier from what the canvas reports (the rung it got, the frame's headroom, the power state, reduced motion); the
  person's choice wins; the look degrades on purpose and the layout never does. 0004's looks over the tiers stand.
- **moon glass holds the browser's graphics ladder and primitives an app builds its own canvas engine from, not an
  engine** (`src/gpu/`). Small, explicit and composable, no state held outside the objects the app is handed, with
  defaults an app may take or replace:
  - `acquire(canvas, { prefer, require, force, shaders, webgpu, webgl2 })` opens a device on the best rung, WebGPU,
    then WebGL2, then the 2D canvas, and says which (`rung`, `name`) and why each rung above was passed (`missed`,
    and `reason`, a sentence an app shows beside its info line, `WebGPU · full`). `?gpu=webgl2` in the address (or
    the older `?path=`) forces a rung; `require` is the lowest the app accepts, below which every reason is thrown. A
    lost device or context is a promise (`lost`) with why, and when the same canvas may be acquired again.
  - **A small shared surface, only what every rung does honestly:** textures in (an image, a video frame, a canvas,
    pixels), samplers, a full-screen image pass with uniforms into a target or the screen, and a target read back
    (RGBA, the top row first, on every rung). Everything else is the rung's own, through `raw` and the escape
    hatches (`gpuTexture`, `glTexture`, `canvasOf`): WebGPU's device for compute, storage buffers and bind groups
    of the app's own; WebGL2's context and state; the 2D canvas's context. No lowest-common-denominator abstraction
    over everything.
  - **Shaders are native here and the app's own:** a shader is the forms the app wrote, WGSL for WebGPU, GLSL ES 3.0
    for WebGL2, a function of the 2D context (drawImage, a CSS filter, a loop over ImageData) for the 2D canvas; it
    runs on the rungs it has a form for, and says so (`runs`). No translator. moon glass supplies only the vertex
    stage, one triangle with `uv` (0,0) at the top left on every rung. No shader is taken from Darkroom or elsewhere.
  - **The frame loop is the app's frame scheduler** (`frames.ts`): GPU work is drawn in it, never in a loop of its
    own (the lesson of three's hidden loop, 0004). `gpuSurface` is the default surface: a canvas acquired, sized at
    the tier's detail, drawn only when asked, a badge with the rung and tier, a lost device acquired again and the
    app's engine built again on it.
- **The rung and the tier are separate things.** The rung is what the machine and the app's shaders allow, fixed
  when a device is acquired (changed only by a loss or a force); the tier is what is drawn with it, chosen each
  frame. The rung caps the tier as 0001 said (the 2D canvas draws *flat*, WebGL2 *reduced*, unless the person chose),
  each surface from its own rung (`gpuSurface` asks `tier(rung)`, so two viewports on two rungs may draw two tiers),
  and the tier sets what an engine spends on its rung (the example's blur at half size at *reduced*, none at *flat*).
  Reduced motion makes motion calm on any rung.
- **Beside the three.js module (0004).** One device per canvas: a canvas that took a context of one kind can take no
  other, and the ladder says so (`taken`). A viewport may show both by stacking two canvases, or by giving three's
  canvas to a `src/gpu` texture each frame (one copy); it never gives one canvas to both. The two report the same
  rung: the address's `?gpu=` forces every viewport of the page alike (this ladder, `src/canvas/ladder.ts` and the
  three.js surface read it), and an app holding a device passes its rung to `threeSurface` (`rung`), which three's
  `WebGPURenderer` then draws on (the 2D canvas excepted: three has no 2D renderer, and says so).
- **carmack-canvas** (Rust on wgpu) stays an engine an app may host behind the one surface interface (0002); its
  backends are its own ladder, on its own canvas.
- **A sample, not the module:** `examples/effects/` composes an effect chain (exposure, a two-pass blur, a vignette,
  written fresh here) from the primitives alone, with one table of pixel expectations every rung it claims is held
  to. The demo shows it as the Effects view.

Open: the API's shapes (the names, the binding convention, whether a pass may draw into part of a target, a frame's
passes in one command buffer) may change as Darkroom and Motorworks are moved onto it.

## Reasons

- The owner's direction above: primitives with good ladders, shaders native to moon glass, and moon glass as the
  visual layer for everything.
- Darkroom and Motorworks each wrote a ladder, upload code and readback; written once, held by tests and a browser
  check on every rung, they are not written again.
- A small honest shared surface keeps each rung's power within reach: an app that needs compute takes WebGPU's device
  and says `require: 'webgpu'`, instead of a wrapper that hides what WebGPU can do.
- Shaders written twice can drift; one table of pixel expectations run on every rung catches a form that does.

## Alternatives considered

- **Keep 0001's split: moon glass never touches the GPU, carmack-canvas holds the ladder.** carmack-canvas has no
  browser build to host yet, and every app on moon glass wrote its own WebGL and WebGPU meanwhile.
- **A full engine (scene graph, materials, a render graph).** Opinions every app must take or fight; the owner asked
  for primitives, like Zig's.
- **One shader language translated to the others (WGSL to GLSL, or a node graph).** A translator to keep and its
  corner cases to learn; the app writing each form it needs is explicit, and the rungs it covers are plain.
- **A lowest-common-denominator API over WebGPU and WebGL2 (buffers, pipelines, vertex layouts for all).** Hides
  WebGPU's compute and storage, and makes the 2D canvas pretend; the shared surface is what all three do honestly.
- **Reuse Darkroom's shaders.** The owner said not to.

## Consequences

- Every rung a shader claims is held to the same pixels; a rung that cannot meet them does not claim it.
- `src/gpu` must follow WebGPU as browsers ship it, with no WebGPU types (TypeScript's DOM types lack them and nothing
  may be installed): its objects are loosely typed at the edges.
- The WebGPU rung is checked in the headless shell here on SwiftShader's Vulkan, with the flags in
  `src/check/browser.mjs` (`WEBGPU_FLAGS`); with `--enable-unsafe-webgpu` alone a device opens but is destroyed as
  it presents. A real GPU is not checked here.
- A new kind of shared primitive (a mesh pass, a compute step common to all) is a new entry, and shared only where
  every rung does it honestly.
- `src/canvas/ladder.ts` stays for an app whose renderers are whole per rung; `src/gpu` is the lower layer.

## Where it lives

- `src/gpu/` (`rungs.ts` the pure parts, `acquire.ts`, `webgpu.ts`, `webgl2.ts`, `canvas2d.ts`, `shader.ts`,
  `surface.ts`, `types.ts`), `src/styles/gpu.css`; `test/gpu.test.ts`.
- `examples/effects/` (the chain, its shaders, the test card, the expectations), `test/effects.test.ts`,
  `test/effects.mjs`; the demo's Effects view, `demo/effects.ts`.
- `src/core/tiers.ts` and `src/styles/tiered.css` (the tiers, as 0001 had them); `src/canvas/ladder.ts` (`?gpu=`);
  `src/three/surface.ts` (`rung`).
