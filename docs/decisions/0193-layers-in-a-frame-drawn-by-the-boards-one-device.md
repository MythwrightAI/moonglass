# 0193: Layers in a frame are drawn by the board's one engine, which the app hands in

## Status

proposed

## Date

2026-12-17

## Context

`FrameCanvas` (0068, 0192) draws frames as the app's HTML, and some frames hold pictures drawn on the GPU. 0111 (still
proposed; building may begin) says how: a canvas in the frame's HTML for each layer, every one drawn by one device, set
up as it comes into sight and let go as it leaves, a settle bounded by time. This entry is the part that does it, and what
an app writes.

## Decision

- **A layer is a `FrameLayer` in the face**, put by the app anywhere among its HTML, with its box in the frame, what draws
  it (`draw(device, size)`, with src/gpu's own pass) and a value of what it shows (`drawn`), another one having it drawn
  again. It is named by `label` for a reader, and a press on it goes to the frame.
- **One engine a board, handed in**: `layers={() => boardLayers(app.frames)}`. `FrameCanvas` tells it what is seen and
  lets go of it as it leaves the page. A board given none imports none of it, as a graph's third dimension is (0088).
- **Which layers hold a picture, and when each is drawn, is pure** (`planLayers`, `src/core/framelayers.ts`): those in
  sight alone; one with no picture at once; one of another size once the zoom has been still 150 ms, a slice a frame
  (`settling.ts`), the next begun when the GPU has done the last.
- **At rest a picture has a pixel for each of the screen's**, at most 4,096 a side. canvas-mix recommended sizes held to
  half-octave steps; on a screen at 150% that draws every layer at 94% of its size and leaves it soft while nothing moves.
- **WebGPU, else the 2D canvas.** WebGL2 is passed over: a context a canvas stops at about sixteen, and the way 0111
  recommends (one context, a fixed target, pieces copied out) is not measured as recommended.
- **A layer that cannot be drawn is hatched and said** in a sentence (`report`), and not tried again every frame; a device
  lost is opened again and what is in sight drawn anew.

## Reasons

- In the HTML, a layer may lie over some of a frame's words and under others, which one plane under the board cannot do.
- Handed in, the GPU module stays out of every app that draws none; the engine is tested with stand-ins for the device,
  the clock and the canvases, with no browser.
- What the GPU holds is bounded by the window: in the rules' test a board of 2,000 layers holds at most 40.

## Alternatives considered

- **Layers as data on the frame**, the kit placing the canvases. Their place among the frame's HTML would need a language
  of its own; the face already says it.
- **Sizes held to steps at rest, as measured.** Fewer pictures drawn after a small zoom, at the price above.
- **WebGL2 with a context a canvas.** Past sixteen layers the first go blank.

## Consequences

- A browser with WebGL2 and no WebGPU draws layers on the 2D canvas, so a shader gives a 2D form to be drawn there.
- The settle has more to draw after a zoom than was measured with steps; it is to be measured on a real GPU with 0111's
  open measurements.
- Not yet: the WebGL2 rung, a layer larger than 4,096 a side drawn only where it is seen, exporting a frame with its
  layers, and a layer that moves by itself (the app changes `drawn` for now).

## Where it lives

`src/core/framelayers.ts` (`test/framelayers.test.ts`), `src/gpu/boardlayers.ts` (`test/boardlayers.test.ts`),
`src/preact/framelayer.tsx`, `src/preact/framecanvas.tsx`, the demo's Boards, `test/framelayers.mjs`, `docs/parts.md`.
