# 0142: One device acquired once, and each canvas's surface configured from it

## Status

accepted

## Date

2026-12-14

## Context

[0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md) gave `src/gpu` one way in: `acquire(canvas)` climbs the
ladder for one canvas and opens a device for it alone, configured opaque. It said "one device per canvas", meaning a
canvas that took a context of one kind can take no other.

canvas-mix (`docs/canvas-mix.md`) found that a device a canvas cannot scale: on WebGPU D3D12 the browser refused devices
at 100 frames (`E_OUTOFMEMORY`) and took 1.5 s and a gigabyte to open 50. Way c, every layer's canvas drawn by one
device, opened 250 frames as readily as 50. [0111](0111-frame-canvas-layers-drawn-by-one-device.md) (proposed) says that
`src/gpu` splits acquiring from configuring first, in a batch of its own, whatever 0111 decides in the end. The
analyst's second review of canvas-mix asked for it at once (card moonglass-70): `acquireDevice`, and a per-canvas
`configure({ alphaMode: 'premultiplied' })` with `unconfigure()`.

This entry amends 0008's "one device per canvas"; the rest of 0008 holds as it was written.

## Decision

- **`acquireDevice(ask, first?)`** climbs the same ladder with the same asks, reasons and refusals as `acquire`, and
  opens a `SharedDevice` with no canvas: on WebGPU one adapter and GPUDevice; on WebGL2 and the 2D canvas the rung
  alone, tried on a scratch canvas let go at once (or on `first`, the first canvas it will configure).
- **`configure(canvas, { alphaMode })`** gives a canvas its surface from that device, as a `Device` with the shared
  surface 0008 describes. `premultiplied` is the default, so a canvas among a page's HTML shows what lies under it;
  `opaque` covers it. Asked again for the same canvas, it gives back the same device, configured again where it was let go.
- **`device.unconfigure()`** lets a canvas's surface go (its pixels and what the GPU holds for them) as it leaves sight,
  keeping the shared device and what was made through it. A pass into that canvas is refused until it is configured
  again. `configured()` says which; the shared device counts its configured canvases.
- On WebGPU every canvas is configured from the one GPUDevice: textures, targets, pipelines and frames in flight are
  the device's, read from any canvas, and a loss is told by the shared device and by every canvas still configured.
- WebGL2 and the 2D canvas have no device apart from a canvas's context: each canvas configured opens its own context on
  the rung the ladder chose, letting its pixels go by becoming one pixel and getting its size back when configured
  again. How one WebGL2 context hands pictures to many canvases stays open in 0111.
- **`acquire(canvas)` is unchanged to its callers**: `acquireDevice` with that canvas, configured opaque, its device
  let go with it. `gpuSurface`, the backdrop layer and the Effects view keep it.

## Reasons

- canvas-mix's figures: one device a layer does not open past about 16 contexts on WebGL2 or 100 devices on WebGPU, and
  costs 130 to 160 ms a WebGPU device; one device with each canvas configured from it opened 250 frames.
- Virtualization (0111's bound on memory) needs a canvas's surface let go and taken again without opening a device.
- Premultiplied alpha is what lets a GPU layer lie between two pieces of a frame's HTML, way c's reason over way a.
- The analyst's review: needed whatever 0111 decides, clean and reversible.

## Alternatives considered

- **Keep `acquire` alone, and let an app share `raw.device` itself.** Every app would write the configuring, the
  losses and the pipelines twice, and a texture made through one canvas's device would not be known to another's.
- **Make `acquire` premultiplied too.** It would change what every existing surface draws where its shaders put out
  alpha below one; a canvas alone keeps opaque, and a canvas among HTML asks for premultiplied.
- **One WebGL2 context drawing every canvas now** (`bitmaprenderer`). canvas-mix measured it missing frames on a real
  GPU; it is 0111's open question, not this entry's.

## Consequences

- An app with many canvases acquires once and configures each: `FrameCanvas` (0068, 0111) builds on it.
- WebGL2 still holds a context a configured canvas, so its count is the browser's (about sixteen); a canvas out of sight
  should be unconfigured or disposed, and a configure past the browser's count is refused in a sentence.
- A texture made through a WebGL2 or 2D canvas's device is that canvas's alone; on WebGPU any canvas's.
- `test/gpu.test.ts` holds the shapes with stand-ins, and `test/onedevice.mjs` six canvases on every rung in a browser,
  premultiplied over the page and unconfigured and configured again.

## Where it lives

`src/gpu/shared.ts` (`acquireDevice`, `SharedDevice`, `ConfigureAsk`), `src/gpu/webgpu.ts` (`openGpuDevice`,
`webGpuCore`, `webGpuCanvas`), `src/gpu/types.ts` (`configured`, `unconfigure`, `heldSurface`), `src/gpu/acquire.ts`,
`demo/layers.ts`, `test/gpu.test.ts`, `test/onedevice.mjs`.
