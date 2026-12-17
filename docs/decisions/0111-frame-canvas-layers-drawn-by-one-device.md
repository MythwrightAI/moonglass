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

A second pass the same day (moonglass-71, `docs/canvas-mix.md`, *The second pass*), still proposed, read the frames
presented from Chrome's own trace and ran c at 500 frames, with lazy contexts, a virtual DOM, a preview size for layers
coming into sight during a zoom, pictures held to half-octave levels and settles drawn in slices. Its WebGL2 runs (a
fixed target copied out cropped, and a pool of contexts), the non-D3D12 paths, hiding the page and a realistic export
were finished on the RTX in a second sitting (`results/2026-12-15-71-*.json`).

Amended again (moonglass-137), still proposed, as the analyst's second review asks: it accepts with conditions, and
building may begin. A layer larger than WebGL2's target is drawn in pieces cropped to what is seen (`src/core/pieces.ts`);
a settle is bounded by time, not by four layers (`src/core/settling.ts`); the harness counts what a settle misses apart
from the steps (`settle missed`) and offers a settle by time (`+budget8`). The WebGL2 way as recommended (fixed, 2,048,
not sliced) is still to be measured on D3D11 and OpenGL, and a tab hidden and shown again to be checked by hand: both on
the owner's screen, while they are away.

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
- **A settle is bounded by time** (moonglass-137): each frame draws the layers due, the largest first, as many as are
  guessed to fit in about 8 ms and never none, so one layer larger than that (4,096 by 2,048) is drawn alone and a frame
  of small layers takes as many as fit. The guess is a fixed cost a slice, the rung's (the wait in the GPU process; on
  WebGL2 the target's picture taken), and a cost a megapixel learned from each slice's time to when the GPU had done it
  (`src/core/settling.ts`). A count of layers a frame would leave a slow machine late and a fast one idle.
- **On WebGL2, a layer larger than the target is drawn in pieces cropped to what is seen** (moonglass-137): the part of
  it in sight, in its picture's pixels, is cut on a grid of the target's side (2,048) anchored at the layer's own corner,
  so a piece's edges stay put as the board pans, and each piece is drawn one pixel for one, never scaled, so nothing
  blurs. The pieces due are packed into the target in shelves, a pass at a time. Each is drawn under a scissor and a
  viewport of its own box, the layer's drawing offset by its piece's corner, and the painter sets its state again (program,
  uniforms, blending, scissor) before each layer, so nothing one layer draws or leaves set reaches another. Each piece
  is copied out into its place in the layer's 2D canvas, which is only as large as the part in sight (`src/core/pieces.ts`).
- Selection, snapping and undo are the board's data; an export draws a frame's HTML with each layer as a picture in place.
- **The WebGL2 rung is open**: one context off the page handing each canvas its picture (`bitmaprenderer`) missed two
  or three frames on the RTX, so another way of handing pictures over is tried before this entry is accepted.

## Reasons

- No cap at any count: b lost all but 16 layers on WebGL2, and on WebGPU D3D12 refused devices at 100 frames
  (`E_OUTOFMEMORY`); c opened 250 frames as readily as 50.
- c on WebGPU kept 60 Hz in every phase at every count on the RTX: a pan 0.3 to 0.5 ms, a live zoom 10 to 15 ms, the
  settle 13 to 16 ms with no frame missed, 30 layers animating 7 to 10 ms (95th percentiles).
- Read from the display's swaps (moonglass-71), c missed no vsync in any phase at 50, 250 or 500 frames; its live zoom
  went from 11.7 to 13.3 ms and its worst settle from 11.7 to 14.8 between 50 and 500 frames. Most of a step is the wait
  in Chrome's GPU process: a clear of one texture issued as a frame begins waits 2.9 ms, the page's own work for 71
  layers was under 5 ms.
- Settles drawn four layers a frame and pictures held to half-octave levels brought the worst slice to 7 to 8 ms where
  a settle has several layers, and a live zoom to 8.1 to 9.4 ms; one layer of 4,096 by 2,048 took 8.9 to 10.4 ms. At
  500 frames every settle frame was under 10 ms and no vsync was missed; kept c missed 66 and grew 3.3 GB.
- A layer coming into sight during a zoom drawn at most 512 pixels a side took away the zoom-out's memory spike: the
  GPU process grew 81 to 86 MB after the gesture, against 173 to 175 without, and kept c's 90 to 92.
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
- Before this entry is accepted: the WebGL2 way as recommended (one context, a fixed target of 2,048, a settle not
  sliced) is measured on D3D11 and OpenGL with what each settle misses counted (`run.mjs`, `settle missed`), and a tab
  hidden and shown again is checked by hand. Firefox, Safari and macOS's Metal, Linux's Vulkan and a display faster than
  60 Hz are checked once the engine is in, not before acceptance (moonglass-137): only Chrome on Windows with one GPU and
  a 60 Hz display has been run.
- The WebGL2 rung has a way that keeps near 60 Hz (moonglass-71): one context drawing into a target of a fixed size,
  each picture copied out cropped into its layer's 2D canvas. On D3D11 it settled in 5.6 to 8.1 ms against the bitmap's
  51 to 69, and with levels and a target of 2,048 zoomed live in 8.7 to 14.6 ms, missing 1 to 6 vsyncs over a whole page
  against the bitmap's 330 to 949; on ANGLE's OpenGL, 9.3 to 9.7 ms and 4. Its GPU process stays flat over the board,
  about 800 MB with a target of 4,096 and 340 to 410 with one of 2,048. A pool of 16 contexts missed 104 to 205 vsyncs
  and held over a gigabyte. Whether this settles the rung, as the Decision's last bullet asks, is the owner's word.
- Chrome 158 on Windows offers WebGPU only on D3D12: with Vulkan turned on it composites in software and finds no
  adapter. WebGL2 on ANGLE's Vulkan is composited in software there and misses thousands of vsyncs in every c.
- Hiding the page could not be tested through the DevTools protocol: neither a tab in front nor a minimized window made
  a driven page hidden. No context was lost and the pictures stayed on screen; recovery after a real hide is still to
  be seen. Lazy contexts and a virtual DOM changed nothing measurable at up to 500 frames.
- A realistic export through `foreignObject` matched a screenshot of the frame to 0.5 to 1.1 % of its pixels once
  fields' values, scroll, blobs and every stylesheet were put back into the clone, on every rung and on OpenGL alike; as
  the first pass made it, 25 %.
- Opening a WebGPU device costs 130 to 160 ms on the RTX in every way, against 21 to 65 for WebGL2; a board opens no
  faster than its device.

## Where it lives

`experiments/canvas-mix/` (`index.html`, `mix.js`, `more.js`, `run.mjs`, `results/`), `docs/canvas-mix.md`;
`src/core/settling.ts` and `src/core/pieces.ts` with their tests (`test/settling.test.ts`, `test/pieces.test.ts`).
