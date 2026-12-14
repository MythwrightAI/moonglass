# 0111: FrameCanvas's GPU layers are canvases in the frames, drawn by one device

## Status

proposed

## Date

2026-12-14

## Context

`FrameCanvas` (0068) puts frames of HTML on an endless board, and some frames hold layers drawn on the GPU. canvas-mix
(moonglass-11, `docs/canvas-mix.md`) tried four ways of mixing them on WebGPU, WebGL2 and the 2D canvas with 50 frames:
one plane under the HTML (a), a canvas and a context a layer (b), a canvas a layer all drawn by one device (c), and a
frame all web or all art (d).

Amended the same day (moonglass-59), still proposed. The analyst's review found the first figures unsound: way a's
WebGL2 context was lost unseen, `gl.finish()` timed nothing, zoom was not like for like, and all of it was software.
The harness was fixed and run on an RTX 4070 Ti in Chrome on Windows (D3D12), at 50, 100 and 250 frames of three sizes
at a device ratio of 2 (`docs/canvas-mix.md`, *The figures on an RTX 4070 Ti*).

## Decision

- **Way c**: a GPU layer is a `<canvas>` inside its frame's HTML, in its z-order, every one drawn by one WebGPU device
  from `src/gpu`'s `acquire`; on the last rung by the 2D canvas.
- **Viewport virtualization**: a layer's canvas is configured as it comes into sight and unconfigured as it leaves
  (`unconfigure()`, its size let go), so what the layers hold is bounded by the window, not by the board.
- **`src/gpu` splits acquiring from configuring**: a device is acquired once, and each canvas is configured from it
  with `alphaMode: "premultiplied"` and unconfigured again. Today `acquire` opens one device per canvas and configures
  it opaque (0008); that change comes first, in a batch of its own.
- A pan moves the page and draws only the layers coming into sight; a zoom scales the old pictures and redraws those in
  sight 150 ms after it rests.
- Selection, snapping and undo are the board's data; an export draws a frame's HTML with each layer as a picture in place.
- **The WebGL2 rung is open**: one context off the page handing each canvas its picture (`bitmaprenderer`) missed two
  or three frames on the RTX, so another way of handing pictures over is tried before this entry is accepted.

## Reasons

- No cap at any count: b lost all but 16 layers on WebGL2, and on WebGPU D3D12 refused devices at 100 frames
  (`E_OUTOFMEMORY`); c opened 250 frames as readily as 50.
- c on WebGPU kept 60 Hz in every phase at every count on the RTX: a pan 0.3 to 0.5 ms, a live zoom 10 to 15 ms, the
  settle 13 to 16 ms with no frame missed, 30 layers animating 7 to 10 ms (95th percentiles).
- Virtualized, c's GPU process grew 173 to 184 MB at 50, 100 or 250 frames; kept, a tour of the board grew it 349, 664
  and 1,680 MB. Virtualization is what keeps c bounded.
- It exports on every rung, and a layer may lie between two pieces of a frame's HTML, which a cannot do.

## Alternatives considered

- **a, one plane under the HTML.** The cheapest per frame (a settle 3 to 6 ms), but a layer can never lie between two
  pieces of HTML, and every pan redraws the board.
- **b, a context a layer.** 16 contexts on WebGL2; on WebGPU 1.5 s and a gigabyte to open 50 devices, none at 100.
- **c kept, every picture held once drawn.** The same speed as c, memory growing with the board.
- **d, a frame web or art.** Nothing c lacks, and no mixed frame.
- **c's WebGL2 rung as tried**: 55 ms a live zoom step, 43 to 49 ms a settle and 39 to 42 ms for 30 animating layers,
  where a on WebGL2 took 3 to 9 ms. To try: a target of fixed size copied out cropped, a pool of at most 16 contexts
  lent to the layers in sight, or a's plane for frames whose layer lies under all their HTML.

## Consequences

- `FrameCanvas` is built on c with virtualization, once `src/gpu` configures many canvases from one device; way a stays
  for what lies under a whole board (a backdrop).
- Before this entry is accepted: the WebGL2 rung keeps 60 Hz on a real GPU, and Firefox, Safari and macOS's Metal, and
  Linux's Vulkan, are measured. Only Chrome on Windows with one GPU and a 60 Hz display has been run.
- Opening a WebGPU device costs 130 to 160 ms on the RTX in every way, against 21 to 65 for WebGL2; a board opens no
  faster than its device.

## Where it lives

`experiments/canvas-mix/` (`index.html`, `mix.js`, `run.mjs`, `results/`), `docs/canvas-mix.md`.
