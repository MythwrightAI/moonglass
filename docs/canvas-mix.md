# How a canvas mixes HTML frames and GPU-drawn layers

moonglass-11 (queue item 7, the coordinator's): before `FrameCanvas` (decision 0068) is built, four ways of putting
HTML frames and GPU-drawn layers on one endless board were tried side by side, each on WebGPU, WebGL2 and the 2D canvas.
The prototype is `experiments/canvas-mix/` (`index.html`, `mix.js`), run by `run.mjs`; what it said is kept in
`experiments/canvas-mix/results/`.

## The four ways

- **a, separate planes**: one GPU canvas under the whole board, the HTML over it; a layer is never between two pieces of
  HTML. Every pan redraws the plane.
- **b, a canvas a layer**: each GPU layer a `<canvas>` inside its frame's HTML, in its z-order, each with a context of
  its own (a WebGPU device each, or a WebGL2 context each).
- **c, one device, many canvases**: the same canvases, all drawn by one WebGPU device; on WebGL2 one context off the page
  whose picture is handed to each canvas (`bitmaprenderer`).
- **d, a frame either web or art**: a frame is all HTML or one canvas, never both; the canvases drawn as in c.

Each frame of a, b and c is mixed: an HTML card, a GPU layer, and an HTML caption with a button over the layer. The board
is the same data in every way: 50 frames of 240 by 160 px in rows of ten.

## What was measured

- **Pan and zoom** (`bench`): 60 steps of 8 px across, then 60 of zoom by 1% in and out, each step's own work and the
  gap between frames, as median, 95th percentile and most, in milliseconds. A pan moves the page's own transform; only
  way a redraws on a pan. A zoom redraws every layer at its new size in every way.
- **The cap on contexts** (`capProbe`): contexts made one at a time, each drawn once, until 64; how many were lost and
  the first lost.
- **One selection** (`hitProbe`): a point on a frame's HTML and one on its art, chosen through the page's own hit test;
  whether each finds its frame.
- **Exporting a mixed frame** (`exportProbe`): the frame's HTML through an SVG's `foreignObject`, its art put in as a
  picture in its place, drawn to a canvas; whether the art is in the picture where it was.
- Snapping and undo are the board's data in every way (the frames are boxes the app keeps, `core/snapping.ts`), so they
  are the same across the four and were not measured apart.

## The figures

Run on 2026-12-14 (`results/2026-12-14.json`) in headless Chromium 149 on this machine, WebGPU on SwiftShader's
Vulkan and WebGL2 on SwiftShader: all in software, so the figures compare the ways with each other and say nothing of a
machine with a GPU. 50 frames, a window of 1440 by 900. Times in milliseconds, the 95th percentile of 60 steps; a frame
gap of 16.7 is every frame drawn, 33 one missed, 50 two.

| Way | Rung | Ready | Pan work | Pan gap | Zoom work | Zoom gap | Layers lost | Both chosen | Exported |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| a | WebGPU | 93 | 11.3 | 16.7 | 23.7 | 33.3 | 0 | yes | yes, 127 |
| b | WebGPU | 843 | 0.1 | 16.7 | 35.8 | 50 | 0 | yes | yes, 119 |
| c | WebGPU | 58 | 0.1 | 16.8 | 25.3 | 50 | 0 | yes | yes, 29 |
| d | WebGPU | 107 | 0.1 | 16.7 | 20.9 | 33.3 | 0 | yes | yes, 29 |
| a | WebGL2 | 48 | 0.2 | 16.7 | 0.2 | 16.7 | 0 | yes | no |
| b | WebGL2 | 319 | 0.1 | 16.8 | 21.7 | 33.4 | 34 | yes | no |
| c | WebGL2 | 78 | 0.1 | 16.8 | 35.9 | 50.1 | 0 | yes | yes, 21 |
| d | WebGL2 | 71 | 0.1 | 16.7 | 28.3 | 33.5 | 0 | yes | yes, 12 |
| a | 2D | 42 | 0.3 | 16.8 | 0.3 | 16.8 | 0 | yes | yes, 23 |
| b | 2D | 52 | 0.1 | 16.8 | 5 | 16.7 | 0 | yes | yes, 24 |
| c | 2D | 41 | 0.1 | 16.8 | 5 | 16.7 | 0 | yes | yes, 24 |
| d | 2D | 38 | 0.1 | 16.8 | 3.9 | 16.8 | 0 | yes | yes, 24 |

The cap on contexts, 64 made one at a time: WebGL2 lost 48, the oldest first (Chromium keeps 16); WebGPU with a device
each lost none, nor with one device shared; the 2D canvas none. A WebGPU adapter gives one device and is then spent, so
a device each needs an adapter each.

## What it says

- **b fails on WebGL2**: past 16 layers the oldest contexts are lost (34 of the board's 50), their art gone and not
  exported. On WebGPU it works, but a device each makes the board slow to open (843 ms against 58 for c) and its zoom
  the slowest (two frames missed at the 95th percentile).
- **a redraws the whole plane on every pan** (11.3 ms a step on WebGPU against 0.1 for the others, and growing with
  what is in sight), and a layer can only lie under all the HTML, never between two pieces of it.
- **c has no cap on any rung**, pans for nothing (the page moves the canvases), opens fastest on WebGPU, and exports on
  every rung. Its zoom redraws every layer at the new size: 25 ms on WebGPU and 36 on WebGL2 in software, a frame or
  two missed; a GPU would take a small part of that, and a zoom could draw at the old size until it rests.
- **d** is c with half the layers (a frame all web or all art); it gains nothing c lacks and forbids a mixed frame.
- One selection works in all four: the page's own hit test finds the frame from its HTML or its art (the art's canvas is
  in the frame's element). Snapping and undo are the board's data, the same in all four.

Two figures are not settled: way a on WebGL2 drew its plane (read back in a probe) yet its export came out without the
art, and its zoom work (0.2 ms) is too small to be the drawing's whole cost (WebGL2's calls return before they are
done). Neither changes the choice. Only Chromium was run: where Firefox's and Safari's caps bite is not measured here.

## The recommendation

**`FrameCanvas` takes way c**: each GPU layer a `<canvas>` inside its frame's HTML, in its z-order, all drawn by one
WebGPU device (`src/gpu`'s `acquire`), or on the WebGL2 rung by one context off the page that hands each canvas its
picture (`bitmaprenderer`), and the 2D canvas on the last rung. A pan moves the page and draws nothing; a zoom redraws
the layers in sight at the new size once it rests, the old pictures scaled meanwhile. Selection, snapping
(`core/snapping.ts`) and undo stay the board's data, and an export draws a frame's HTML with each layer put in as a
picture in its place. Way a is kept for what lies under a whole board (a backdrop), not for frames.
