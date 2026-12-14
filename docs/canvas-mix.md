# How a canvas mixes HTML frames and GPU-drawn layers

moonglass-11 (queue item 7, the coordinator's): before `FrameCanvas` (decision 0068) is built, four ways of putting
HTML frames and GPU-drawn layers on one endless board were tried side by side, each on WebGPU, WebGL2 and the 2D canvas.
moonglass-59 made the harness honest after the analyst's review and ran it on a real GPU. The prototype is
`experiments/canvas-mix/` (`index.html`, `mix.js`), run by `run.mjs`; what it said is kept in
`experiments/canvas-mix/results/`.

## The four ways

- **a, separate planes**: one GPU canvas under the whole board, the HTML over it; a layer is never between two pieces of
  HTML. Every pan redraws the plane.
- **b, a canvas a layer**: each GPU layer a `<canvas>` inside its frame's HTML, in its z-order, each with a context of
  its own (a WebGPU device each, or a WebGL2 context each).
- **c, one device, many canvases**: the same canvases, all drawn by one WebGPU device; on WebGL2 one context off the page
  whose picture is handed to each canvas (`bitmaprenderer`). Since moonglass-59 a canvas is configured as its layer comes
  into sight and unconfigured as it leaves (virtualized); **kept c** (`ck`, `keep=1`) holds every picture once drawn.
- **d, a frame either web or art**: a frame is all HTML or one canvas, never both; the canvases drawn as in c.

Each frame of a, b and c is mixed: an HTML card, a GPU layer, and an HTML caption with a button over the layer. The board
is the same data in every way. The **small** board is the first run's: 50 frames of 240 by 160 px in rows of ten. The
**mixed** board has frames of 400 by 300, 800 by 600 and 1280 by 720 in rows 5,760 px wide, at 50, 100 or 250 frames.

## What is measured

Every way draws only the layers in sight, on every rung. A step's work is timed to when the GPU has done it: WebGPU's
`onSubmittedWorkDone`, and on WebGL2 one pixel read back after the last draw. The 2D canvas has no such fence, so its
work is the calls alone. Each step is one frame; the gap between frames shows what was presented on time.

- **Open**: making the device and the canvases, and the first frame drawn, in the page.
- **Pan**: 60 steps of 8 px (small) or 90 of 16 by 4 px (mixed). Way a redraws its plane; the others draw only layers
  coming into sight.
- **Zoom live**: 60 steps of 1 % in and out, every layer in sight redrawn at its size each step, in every way.
- **Zoom gesture and settle**: 1x to 0.25x, to 4x, to 0.5x, 45 steps a leg. While it moves the canvases keep their
  pictures, scaled; 150 ms after a leg ends the layers in sight are redrawn. The settle's work and its worst frame gap,
  over the three legs, are the **settle hitch**.
- **Animation**: 1, 10 and 30 layers drawn again every frame at 0.25x while the board pans slowly, 120 frames.
- **Tour** (RTX runs): every window of the board seen once at 1x, one a frame; what the pictures hold after it.
- **Held**: the pixels the layers' pictures hold (4 bytes each), at most over the phases; way a's plane is its whole.
- **GPU memory** (RTX runs): the browser's GPU process's dedicated memory as Windows counts it, at most during the
  phases less before the page opened; `nvidia-smi`'s whole-card figure before and after each step is kept beside it.
- **Exporting a mixed frame**: its HTML through an SVG's `foreignObject` with its art as a picture in its place; whether
  the art's own colour is where it should be. **One selection**: a point on a frame's HTML and one on its art, chosen
  through the page's own hit test; all four find their frame on every run, so it is not in the tables.
- **The cap on contexts** (`capProbe`): contexts made one at a time, each drawn once, until 64; how many were lost.

A run fails when any context is lost: `webglcontextlost` and `isContextLost()` on every canvas and the context off the
page, and WebGPU's `device.lost`, in every way. Console warnings are kept with the run. Every browser first opens a page
it throws away, so no measured page is the first to bring up the GPU process.

## What the review found, and what changed

The analyst's review (#codebase-review, 2026-12-14) found four faults in the first harness:

- Way a on WebGL2 lost its context 30 ms into the first page, as headless Chromium's GPU process fell back to software.
  Only way b listened for the loss and only console errors were kept, so it went unseen: its export came out without its
  art and its zoom read 0.2 ms. Now every way listens, warnings are kept, a loss fails the run, and a page is thrown first.
- `gl.finish()` returns before the work is done, where WebGPU's `onSubmittedWorkDone` waits for it. WebGL2 now reads
  back one pixel after its last draw, so both rungs are timed to the GPU's done.
- Zoom was not like for like: a culled what was out of sight, b and c drew all 50 and resized every step. Now every way
  culls, and zoom is measured twice: live (every step redrawn) and as a gesture with a debounced settle.
- Software figures are not enough to decide 0111: so the matrix was run on an RTX 4070 Ti, below.

## The headless figures, before and after

Headless Chromium 149 on this machine, WebGPU on SwiftShader's Vulkan and WebGL2 on SwiftShader: all software. The small
board, 50 frames, a window of 1440 by 900 at a device ratio of 1, so the figures compare with the first run's
(`results/2026-12-14.json`, first) and the fixed harness's (`results/2026-12-14-headless.json`, then). Milliseconds, the
95th percentile; ready is the page's address to its first frame.

| Way | Rung | Ready | Pan work | Zoom work | Zoom gap | Lost | Exported |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| a | WebGPU | 93, then 65 | 11.3, then 12.5 | 23.7, then 26.8 | 33.3, then 33.3 | 0 | yes |
| b | WebGPU | 843, then 819 | 0.1, then 0.3 | 35.8, then 26.1 | 50, then 50 | 0 | yes |
| c | WebGPU | 58, then 59 | 0.1, then 0.3 | 25.3, then 23.4 | 50, then 16.7 | 0 | yes |
| d | WebGPU | 107, then 123 | 0.1, then 0.3 | 20.9, then 38.1 | 33.3, then 50 | 0 | yes |
| a | WebGL2 | 48, then 105 | 0.2, then 9.1 | 0.2, then 7.8 | 16.7, then 16.7 | 1 unseen, then 0 | no, then yes |
| b | WebGL2 | 319, then 417 | 0.1, then 0.3 | 21.7, then 19.3 | 33.4, then 33.4 | 34, now failing | no |
| c | WebGL2 | 78, then 78 | 0.1, then 0.9 | 35.9, then 26.3 | 50.1, then 33.4 | 0 | yes |
| d | WebGL2 | 71, then 71 | 0.1, then 0.3 | 28.3, then 19.8 | 33.5, then 33.4 | 0 | yes |
| c | 2D | 41, then 72 | 0.1, then 0.3 | 5, then 3 | 16.7, then 16.7 | 0 | yes |

- **Way a on WebGL2** no longer loses its context and now exports its art. Timed to the GPU, its pan and zoom cost 8 to 9
  ms a step, not 0.2: the first figure was a dead context answering at once.
- **Culling** took c and d's zoom down by a quarter or more on WebGL2, b's by a tenth (30 of the 50 layers are in
  sight at 1x). On WebGPU c's zoom kept every frame at the 95th percentile, where it missed two before.
- **A pan** now costs b, c and d 0.3 ms, not 0.1: layers coming into sight are drawn as they come.
- Software figures move by a third or more from run to run: d's zoom on WebGPU went from 20.9 to 38.1 ms though it now
  draws fewer layers. They rank the ways; they do not size them.
- The mixed board at a device ratio of 2 is in the same file. In software it is ten times slower (c's zoom on WebGL2
  375 ms), which says nothing of a GPU.

## The figures on an RTX 4070 Ti

Run on 2026-12-14 (`results/2026-12-14-rtx.json`): Chrome 158 on Windows 11, WebGPU on D3D12 and WebGL2 on ANGLE's D3D11,
an NVIDIA RTX 4070 Ti (driver 610.88), a display at 60 Hz. Driven from WSL through the DevTools protocol, a throwaway
profile, a window of 1440 by 900 at a device ratio of 2 (emulated), the mixed board. Milliseconds, the 95th percentile;
a gap of 16.7 is every frame shown, 33 one missed, 50 two. Ranges are over 50, 100 and 250 frames.

| Way | Rung | Open | Pan work | Zoom live work | Settle work | Settle gap | Animate 30 work | Animate 30 gap | Exported |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| a | WebGPU | 136 to 157 | 4.7 to 5 | 5.2 to 7.8 | 3.3 to 6.4 | 16.8 | 6.1 to 8 | 16.8 | yes |
| b | WebGPU | 1,498 (50); fails at 100 | 0.2 | 16.5 | 26.4 | 50.1 | 12.2 | 16.7 | yes (50) |
| c | WebGPU | 136 to 152 | 0.3 to 0.5 | 9.6 to 14.5 | 12.7 to 16.3 | 16.8 | 7.3 to 9.6 | 16.8 | yes |
| ck | WebGPU | 128 to 150 | 0.2 to 0.3 | 11.8 to 12.8 | 11.9 to 16.3 | 16.8 | 6.9 to 9.2 | 16.8 | yes |
| a | WebGL2 | 21 to 38 | 6.3 to 8.5 | 6.2 to 7.9 | 3.3 to 4.3 | 16.8 | 7 to 8.3 | 16.8 | yes |
| b | WebGL2 | 151 to 718 | 0.2 to 0.3 | 0.2 to 0.4 | 0 to 0.2 | 16.8 | 0.2 to 0.3 | 16.8 | no |
| c | WebGL2 | 56 to 65 | 0.3 to 0.4 | 55 to 56 | 43 to 49 | 33 to 50 | 39 to 42 | 50 | yes |
| ck | WebGL2 | 39 to 63 | 0.2 to 0.4 | 54 to 58 | 32 to 45 | 33 to 50 | 37 to 42 | 50 | yes |

What the pictures and the GPU hold; the GPU process's growth is over what it held before the page (87 to 101 MB on WebGPU):

| Way | Rung | Held at most, 50 / 100 / 250 | GPU process, 50 / 100 / 250 | After the tour, held |
| --- | --- | --- | --- | --- |
| a | WebGPU | 20 MB at any count | 147 / 149 / 139 MB | 20 MB |
| b | WebGPU | 331 MB (50) | 1,017 MB (50); no devices at 100 | 331 MB |
| c | WebGPU | 132 MB at any count | 173 / 184 / 184 MB | in sight only |
| ck | WebGPU | 331 / 647 / 1,635 MB | 349 / 664 / 1,680 MB | 331 / 647 / 1,635 MB |
| c | WebGL2 | 132 MB at any count | 238 / 355 / 395 MB | in sight only |
| ck | WebGL2 | 331 / 647 / 1,635 MB | 437 / 751 / 1,896 MB | 331 / 647 / 1,635 MB |

- **b fails on both rungs.** On WebGL2 it loses all but 16 contexts (34, 84 and 234 lost) and cannot export; its tiny
  times are dead contexts. On WebGPU 50 devices take 1.5 s to open and a gigabyte, and at 100 Dawn refuses
  (`D3D12 create command queue failed with E_OUTOFMEMORY`), though 64 bare devices on 16 px canvases open.
- **c on WebGPU keeps every frame** at 60 Hz in every phase at every count: a pan 0.3 to 0.5 ms, a zoom redrawn live 10
  to 15 ms, the settle 13 to 16 ms with no frame missed, 30 layers animating 7 to 10 ms. Way a takes a half of that to
  zoom and a third to settle (one pass, one surface), and the same to animate.
- **Virtualization is what bounds c's memory.** Configured on show and unconfigured on cull, c holds 132 MB at most and
  its GPU process grows 173 to 184 MB at 50, 100 or 250 frames. Kept, a tour of the board grows it with the board:
  349, 664 and 1,680 MB, the analyst's estimate of a gigabyte for a real board borne out.
- **c on WebGL2 misses frames.** One context off the page, resized to each layer and handed over by `transferToImageBitmap`,
  costs 55 ms a live zoom step, 43 to 49 ms a settle and 39 to 42 ms for 30 animating layers: two or three frames. Way a
  on WebGL2 does all of it in 3 to 9 ms. Kept or not makes no difference: the cost is the resize and the hand-over.
- **Opening a WebGPU device costs 130 to 160 ms** on this machine in every way, against 21 to 65 ms for WebGL2.
- **Every way exports its art** on both rungs, b on WebGL2 aside.

Not measured on this machine: Firefox (later), Safari and macOS, Linux's Vulkan, a display faster than 60 Hz (a gap
cannot show work under 16.7 ms), and a device ratio of 3. The WSL side was busy with other work (load 4 to 19 on 32
processors). WebGL2's GPU process figures start from what ANGLE kept of earlier pages, so their growth is rough.

## What it says

- **c still wins on WebGPU**: no cap at any count, a pan draws only what comes into sight, every phase keeps 60 Hz, and
  memory is bounded by the window. It needs viewport virtualization to stay bounded, and a device shared by many canvases,
  each configured with premultiplied alpha, which `src/gpu` does not yet offer (0008 holds one device per canvas).
- **c's WebGL2 rung needs another way to hand pictures over.** Resizing one context per layer and transferring a bitmap
  is 2 to 3 frames late on a real GPU. To try next: a target of a fixed size drawn into and copied out cropped, or a pool
  of at most 16 contexts lent to the layers in sight, or way a's plane for frames whose layer lies under all their HTML.
- **b is out**: WebGL2 keeps 16 contexts, and D3D12 runs out of memory making devices past about 64.
- **a** stays the cheapest per frame and keeps its fault: a layer can never lie between two pieces of HTML.
- **d** gains nothing c lacks and forbids a mixed frame.

## The recommendation

**`FrameCanvas` takes way c on WebGPU, virtualized**: each GPU layer a `<canvas>` inside its frame's HTML, in its
z-order, configured from one device as it comes into sight with premultiplied alpha and unconfigured as it leaves. A pan
moves the page and draws only what comes into sight; a zoom scales the old pictures and redraws those in sight 150 ms
after it rests. Selection, snapping (`core/snapping.ts`) and undo stay the board's data, and an export draws a frame's
HTML with each layer put in as a picture in its place. The WebGL2 rung waits for a way of handing pictures over that
keeps 60 Hz on a real GPU; the 2D canvas stays the last rung. Way a is kept for what lies under a whole board.
