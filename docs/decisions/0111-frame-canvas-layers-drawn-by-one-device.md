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

## Decision

- **Way c**: a GPU layer is a `<canvas>` inside its frame's HTML, in its z-order, every one drawn by one WebGPU device
  from `src/gpu`'s `acquire`; on the WebGL2 rung by one context off the page handing each canvas its picture
  (`bitmaprenderer`); on the last rung by the 2D canvas.
- A pan moves the page and draws nothing; a zoom redraws the layers in sight at the new size once it rests.
- Selection, snapping and undo are the board's data; an export draws a frame's HTML with each layer as a picture in place.

## Reasons

- No cap on any rung: b lost 34 of 50 layers on WebGL2 (Chromium keeps 16 contexts), c none.
- A pan costs nothing (a redrew its plane each step, 11.3 ms at the 95th percentile on WebGPU in software).
- It opens fastest on WebGPU (58 ms against 843 for a device each) and exports on every rung.

## Alternatives considered

- **a, one plane under the HTML.** A layer can never lie between two pieces of HTML, and every pan redraws the board.
- **b, a context a layer.** Lost past 16 layers on WebGL2; slow to open with a device each on WebGPU.
- **d, a frame web or art.** Nothing c lacks, and no mixed frame.

## Consequences

- `FrameCanvas` is built on c; way a stays for what lies under a whole board (a backdrop).
- The figures are software rendering in Chromium alone; Firefox's and Safari's caps are not measured.

## Where it lives

`experiments/canvas-mix/` (`index.html`, `mix.js`, `run.mjs`, `results/`), `docs/canvas-mix.md`.
