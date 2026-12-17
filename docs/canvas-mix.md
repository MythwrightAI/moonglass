# How a canvas mixes HTML frames and GPU-drawn layers

moonglass-11 (queue item 7, the coordinator's): before `FrameCanvas` (decision 0068) is built, four ways of putting
HTML frames and GPU-drawn layers on one endless board were tried side by side, each on WebGPU, WebGL2 and the 2D canvas.
moonglass-59 made the harness honest after the analyst's review and ran it on a real GPU. moonglass-71 is the second
pass the analyst's review of that asked for, below under *The second pass*. The prototype is `experiments/canvas-mix/`
(`index.html`, `mix.js`, `more.js`), run by `run.mjs`; what it said is kept in `experiments/canvas-mix/results/`.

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
- **Frames presented** (`--trace`, since moonglass-71): Chrome's own trace read while each phase of steps runs. A swap of
  the display compositor (`Display::DrawAndSwap`) is a frame that reached the screen; a vsync with no swap while the page
  changed something every frame is a frame missed. A gap of `requestAnimationFrame`'s says only when the page's own frame
  began, so it shows a frame missed where none was and none where the compositor dropped one.
- **The fence alone** (`--fence`): what WebGPU's `onSubmittedWorkDone` and WebGL2's pixel read cost with no board, so a
  step's work can be read against it.
- **Hidden and shown again** (`--seen`): the page behind another tab, then its window minimized, for three seconds each;
  whether it was hidden, contexts lost, the first frame after, and whether a screenshot still shows each picture in sight.
- **A realistic export** (`--rich`, `more.js`): a mixed frame 800 by 600 holding fields typed into, a list scrolled, a
  picture from a blob, an inline icon, emoji, a rotated badge with a pseudo-element from a second stylesheet and HTML
  over its GPU layer, exported three ways and each held to a screenshot of the frame.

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

## The second pass (moonglass-71)

The analyst's review of moonglass-59 (card moonglass-71) asked for five things before 0111 is accepted. The RTX runs
below were made on the same machine, Chrome 158 on Windows 11, the mixed board at a device ratio of 2. They began on
2026-12-14 (`results/2026-12-14-71-rtx.json`), stopped when the owner came back to the machine, and were finished in one
sitting while nobody was at it (`results/2026-12-15-71-rtx.json`, `-71-seen.json`, `-71-angle-gl.json`,
`-71-angle-vulkan.json`).

### 1. The harness

- **A canvas resized only where its size changes.** Setting a canvas's size clears it even to the same size, and c's
  WebGL2 rung set its context's size before every draw. Every size is now set only where it differs.
- **The worst settle** is the one that missed the most frames, then the one whose work was longest. A gap of 16.8 ms
  against 16.7 is the same frame shown, so picking by gap alone picked by noise.
- **Frames presented are read from Chrome's trace** (`--trace`), not from `requestAnimationFrame`. Its gaps say when the
  page's frame began: on the RTX it gave a gap of 33 ms in c's tour at 500 frames and in a settle at 250, where the
  display swapped every vsync (the worst swap gap 23.6 and 16.9 ms, none missed).
- **The tour's held memory** counts only windows with a frame in them, and keeps what was held at most beside what was
  held at the end. The first pass's 0 MB was its last window, past the short last row, holding nothing.

Over the 21 WebGPU pages on the RTX, the display missed 70 vsyncs in all phases of steps together: 66 of them kept c's
at 500 frames, one a's at 500, one kept c's at 250 and two lazy c's at 250. Every other page, c at 500 among them,
missed none.

### 2. c on WebGPU at 50, 250 and 500 frames

Four changes were tried on c, each over the one before. **Lazy** makes a layer's context only as it first comes into
sight, and swaps its canvas for a bare one as it leaves. **dom** puts a frame's elements on the page only while it is in
sight. **preview512** is part 3. **levels+slice4** holds a picture's scale to steps of a half octave, so a zoom redraws a
layer only as it crosses one, and draws a settle four layers a frame, the largest first.

Milliseconds at the 95th percentile, then the frames missed and the GPU process's growth; 50 / 250 / 500 frames, and
moonglass-59's figures for c at 50 / 100 / 250 first.

| Way | Zoom live | Settle, worst leg | Tour step | Missed | GPU process, MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| c, moonglass-59 | 9.6 / 11.6 / 14.5 | 13.2 / 12.7 / 16.3 | 15 / 12.4 / 13.9 | not read | 173 / 184 / 184 |
| a | 5.9 / 6.9 / 7 | 3.7 / 4.7 / 4 | 7.2 / 8.5 / 7.1 | 0 / 0 / 1 | 145 / 141 / 147 |
| c | 11.7 / 11.9 / 13.3 | 11.7 / 13.5 / 14.8 | 10.7 / 10.9 / 13.2 | 0 / 0 / 0 | 175 / 173 / not read |
| c kept | 12 / 13.1 / 12.6 | 15.3 / 13.2 / 15.1 | 13.1 / 11.3 / 25.1 | 0 / 1 / 66 | 354 / 1,668 / 3,324 |
| c+lazy | 12.5 / 13.8 / 12.4 | 14.8 / 14.6 / 16.1 | 13.5 / 14.6 / 12.2 | 0 / 2 / 0 | 177 / 174 / 176 |
| c+lazy+dom | 12.9 / 12.5 / 12.3 | 13.6 / 14.3 / 14 | 12.4 / 12.9 / 12.9 | 0 / 0 / 0 | 170 / 175 / 175 |
| c+lazy+dom+preview512 | 12.8 / 12.8 / 15.4 | 13.4 / 13.9 / 12.4 | 13.9 / 11.2 / 11.3 | 0 / 0 / 0 | 81 / 86 / 87 |
| c+lazy+dom+preview512+levels+slice4 | 8.1 / 8.3 / 9.4 | 9.2 / 10.4 / 8.9 | 15.7 / 12.1 / 14.2 | 0 / 0 / 0 | 63 / 84 / 66 |

- **c grows little with the board.** From 50 to 500 frames its live zoom went from 11.7 to 13.3 ms and its worst settle
  from 11.7 to 14.8, with no frame missed at any count. The rise from 9.6 to 14.5 the review saw was within what two
  runs of the same page differ by.
- **Lazy contexts and a virtual DOM changed nothing measurable** at 50, 250 or 500 frames: their figures are c's within
  a millisecond or two either way.
- **Kept c breaks at 500 frames**: the tour grew its GPU process by 3.3 GB and missed 66 vsyncs. Every virtualized c
  stayed at 66 to 176 MB and missed none.
- **What a step costs is mostly waiting in Chrome's GPU process.** Of c's settles, the page's own work (sizing,
  configuring, `getCurrentTexture`) was under 5 ms over 71 layers; the rest was the wait for `onSubmittedWorkDone`. A
  fence alone takes 0.1 ms, but a clear of one texture no canvas shows, issued as a frame begins, waits 2.9 ms (4.3 at
  the 95th percentile): the GPU process is compositing that frame first. A clear of 23 canvases waits 4.2 (11.6). The
  probe run again in the second sitting (`--fence`) said the same: 3.3 (4.2) for a texture, 4.5 (12.1) for 23 canvases.
- **Slices bring a settle under 10 ms where there are several layers.** Four layers a frame took the worst slice of the
  1x-to-0.25x settle to 7.7, 6.9 and 7.3 ms at 50, 250 and 500 frames (six slices, 38 to 41 ms in all) and of the
  4x-to-0.5x settle to 7, 8.1 and 7.1. The 4x leg's one layer, 4,096 by 2,048 pixels, cannot be split and took 9.2,
  10.4 and 8.9 ms: at 500 frames every settle frame was under 10 ms, at 250 that one layer was not.
- **Levels make a live zoom redraw only as it crosses a step**: its median went from 9 to 0.3 ms and its 95th percentile
  to 8.1 and 8.3, the steps where every layer in sight is drawn again.
- A pan stays at 0.2 to 0.7 ms in every c; way a, which redraws its plane, takes 4.4 to 6.5.

`results/2026-12-14-71-slices.json` has the trial that chose four layers a slice over six, at 250 frames.

### 3. The zoom-out spike

On the leg from 4x to 0.5x, the layers coming into sight were drawn at the size they had as they came in, up to 4,096
pixels a side. Kept c draws none of them, as it holds every picture. With **preview512** a layer coming into sight
while the zoom moves is drawn at most 512 pixels a side, and the settle draws it at its size.

| Way | 4x to 0.5x, work a step (50 / 250 / 500) | Drawn while moving | GPU process after the gesture, MB |
| --- | ---: | ---: | ---: |
| c | 8.4 / 9 / 8.3 | 12 | 175 / 173 / not read |
| c kept | 0.2 / 0.3 / 0.5 | 0 | 92 / 90 / 95 |
| c+lazy+dom+preview512 | 7.1 / 7.4 / 8.3 | 12 | 81 / 86 / 87 |
| c+lazy+dom+preview512+levels+slice4 | 7.8 / 7.3 / 8.7 | 12 | 37 / 84 / 41 |

The cap took away the memory: the growth after the gesture fell by about 90 MB, to kept c's. It did not take away the
time, since a draw costs the GPU process's wait whatever its size: 7 ms for a step that draws, against 0.2 for one that
draws nothing.

### 4. WebGL2's ways of handing pictures over

Two more ways were added to c's WebGL2 rung. **fixed** draws into one target of 4,096 by 4,096 that is never resized,
packs the pictures due into it in shelves, and copies each out cropped into its layer's 2D canvas. **pool** lends 15
canvases with a context each to the layers in sight, drawn in place with nothing handed over; past 15 in sight, a
sixteenth context draws by fixed, so the page holds at most 16.

In headless Chromium (software, the small board, `results/2026-12-14-71-headless.json`) both were five to eight times
slower than the bitmap they would replace: a live zoom took 161 ms with fixed and 210 with pool, against 27.6 for c's
bitmap. The cost follows the target's size, not the pictures': with a target of 1,024 by 1,024 (`fixed+target1024`) a
live zoom took 16.9 ms, faster than the bitmap. In software, taking the target's picture copies all 64 MB of it; on a
GPU it should not, so this says which sizes of target to try on the RTX (4,096 and 2,048), not which way wins. At 0.25x
all 50 layers were in sight, so the pool drew 35 of them through its fixed target.

On the RTX, WebGL2 on ANGLE's D3D11 (`results/2026-12-15-71-rtx.json`). Milliseconds at the 95th percentile, the
vsyncs missed over every phase of steps, and the GPU process at the end of the tour; 50 / 250 / 500 frames. *Composite*
is the last way of part 2 (lazy, dom, preview512, levels, slice4).

| Way | Zoom live | Settle, worst leg | Animate 30 | Tour step | Missed | GPU process after the tour, MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 8.4 / 8.5 / 9.4 | 3.3 / 3.9 / 4.3 | 8.2 / 7.4 / 8.4 | 10.2 / 9.3 / 7.9 | 0 / 0 / 0 | 305 / 309 / 306 |
| c, bitmap | 64.9 / 62.7 / 66.2 | 56.4 / 68.8 / 51 | 58.4 / 56.9 / 49.1 | 81.1 / 49.7 / 41.8 | 330 / 469 / 949 | 351 / 533 / 547 |
| c+fixed | 32.9 / 27.3 / 30.8 | 8.1 / 5.6 / 7.8 | 9.1 / 10.2 / 10.1 | 29.3 / 16 / 11.2 | 15 / 15 / 16 | 818 / 822 / 797 |
| c+pool | 79.8 / 50.2 / 62.2 | 89.1 / 65.4 / 67.5 | 10.9 / 18.5 / 16.3 | 58.3 / 51.7 / 38.4 | 104 / 198 / 205 | 1,085 / 1,116 / 1,130 |
| composite+fixed | 19.7 / 24.2 / 14.3 | 16.1 / 17 / 19.6 | 8.7 / 12.1 / 10.4 | 26.9 / 14.5 / 5.1 | 8 / 8 / 7 | 818 / 812 / 797 |
| composite+fixed at 2,048 | 8.7 / 14.6 / 12 | 10.4 / 13.1 / 13.2 | 11.4 / 11.8 / 14.7 | 18.5 / 16.6 / 13.6 | 6 / 1 / 4 | 367 / 412 / 336 |
| composite+pool | 35.5 / 31.9 / 28.6 | 55.5 / 55.8 / 56.4 | 11.9 / 9 / 11.7 | 47.2 / 41.3 / 33.2 | 40 / 66 / 70 | 1,083 / 1,117 / 1,141 |

- **The fixed target is the way for WebGL2.** Against the bitmap it took a settle from 51 to 69 ms down to 5.6 to 8.1,
  30 animating layers from 49 to 58 ms down to 9 to 10, and the vsyncs missed from 330 to 949 down to 15 or 16. With
  the composite and a target of 2,048 a live zoom took 8.7 to 14.6 ms and 1 to 6 vsyncs were missed in all.
- **Its live zoom is still late now and then**: c+fixed's median step was 2.7 to 5.1 ms but its 95th percentile 27 to
  33, as every layer in sight is drawn and the whole target taken each step. Levels, which draw only as a step is
  crossed, cut that; slices made a settle slower with a target, since each slice takes the target's picture again
  (16 to 20 ms against 5.6 to 8.1 in one).
- **The pool is out.** Fifteen canvases with a context each, with the overflow through a sixteenth, missed 104 to 205
  vsyncs and settled in 65 to 89 ms; its GPU process held over a gigabyte.
- **VRAM stays flat over the tour** with fixed and pool: the GPU process at the end of the tour was 40 to 110 MB over
  where it stood after the page opened, and no higher at 500 frames than at 50. It follows the target's size: about
  800 MB with a target of 4,096, 340 to 410 with one of 2,048. The bitmap's grew with the board, 351 to 547 MB.
- **c's bitmap was no better for being resized only where its size changes**: a live zoom of 63 to 66 ms, against 55
  in moonglass-59. The resize was not its cost; the hand-over is.

### 5. A GPU path that is not D3D12, hiding, and a realistic export

**Chrome 158 on Windows offers WebGPU only on D3D12.** Its Dawn lists a Vulkan adapter for the RTX once Vulkan is
turned on (`--enable-features=Vulkan --use-vulkan=native`), but then Chrome composites in software and
`requestAdapter()` answers null, core or compatible. `--use-webgpu-adapter=opengles` (ANGLE's OpenGL ES in
compatibility mode) answers null too. The switch that would put Chrome's own compositor on Vulkan
(`--skia-graphite-dawn-backend`) is for developer builds only.

**WebGL2 can leave D3D11** (`results/2026-12-15-71-angle-gl.json`, `-71-angle-vulkan.json`). With `--use-angle=gl` it
runs on the RTX's OpenGL 4.5, Chrome still compositing on the GPU; with `--use-angle=vulkan` on Vulkan 1.4, but Chrome
then composites in software and reads every canvas back. Milliseconds at the 95th percentile; 50 / 250 frames on OpenGL,
250 on Vulkan.

| Way | OpenGL: zoom live | OpenGL: settle | OpenGL: missed | OpenGL: GPU process, MB | Vulkan: zoom live | Vulkan: missed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 7.4 / 8 | 1.9 / 2.1 | 0 / 0 | 356 / 410 | 3.5 | 52 |
| c, bitmap | 67.1 / 67.6 | 77.1 / 86 | 1,092 / 1,311 | 570 / 659 | not run | not run |
| c+fixed | 30.4 / 25.9 | 3.8 / 4.3 | 5 / 14 | 1,573 / 1,599 | 89.4 | 2,182 |
| c+pool | 68.7 / 45.7 | 100.9 / 88.9 | 137 / 194 | 966 / 963 | 95.3 | 1,672 |
| composite+fixed | 9.3 / 9.7 | 7.2 / 7.2 | 4 / 4 | 880 / 937 | 86.2 | 2,240 |
| composite+pool | 30.5 / 18 | 50.6 / 56.5 | 55 / 110 | 986 / 1,000 | 33.9 | 1,694 |

- **On OpenGL the fixed target holds as on D3D11, a little better**: the composite with it zoomed live in 9.3 and 9.7 ms,
  settled in 7.2 and missed 4 vsyncs in all; the bitmap and the pool missed hundreds. Its target of 4,096 took the GPU
  process to 1.6 GB after a zoom to 4x and held it there; the composite, at 880 to 940 MB, did not grow over the tour.
- **On Vulkan with software compositing every c misses thousands of vsyncs**: the compositor reads each canvas back
  every frame. Only way a, one plane, kept near 60 Hz (52 missed). This says what Chrome on Windows does with ANGLE's
  Vulkan, not what Vulkan does: Linux's Vulkan is still to be run.

**Hiding the page could not be tested through the DevTools protocol.** In a Chrome started without the switches that
keep a hidden page drawing (`results/2026-12-15-71-seen.json`), neither a tab opened in front of the page in its window
nor the window minimized (`Browser.setWindowBounds`) made the page hidden: `document.visibilityState` stayed `visible`
through three seconds each, in every way. A page driven through the protocol is kept visible, so tab-switch and
visibility recovery still need a person at the machine or a driver outside the browser. What it did show, after each:
no context was lost, every picture checked was still on screen, and drawing those in sight again took 4 to 21 ms (47 to
57 for c's bitmap).

**The realistic export works once the clone is given back what it loses.** Held to a screenshot of the frame on the RTX
(1,600 by 1,200 pixels), in every way on WebGPU and WebGL2 alike, the first pass's export differed in 25.2 to 25.7 % of
its pixels; with every stylesheet, 0.9 to 1.5 %; with fields' values as attributes, scroll as a shift and blobs as data
too, 0.5 to 1.1 %, the edges of text drawn apart. Its art matched in all three. The fields differed whole in the first,
since their rules were in a second stylesheet, by 6.6 % in the second (their values missing) and not at all in the
third. It took 18 to 33 ms, on OpenGL the same (0.5 %).

### The headless figures

Headless Chromium 149 on this machine, all software, the small board of 50 frames at a device ratio of 1, as the
earlier headless figures (`results/2026-12-14-71-headless.json`). Milliseconds at the 95th percentile; missed is the
vsyncs with no swap over every phase of steps.

| Way | Rung | Pan | Zoom live | Settle, worst leg | Animate 30 | Tour step | Missed | Exported |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| a | WebGPU | 12.5 | 29.3 | 7.9 | 8.9 | 18.3 | 10 | yes |
| c | WebGPU | 0.4 | 22.8 | 5.5 | 4.7 | 6.7 | 5 | yes |
| c kept | WebGPU | 0.3 | 21.8 | 5.4 | 4.5 | 16.8 | 1 | yes |
| c+lazy+dom+preview512+levels+slice4 | WebGPU | 0.9 | 3.8 | 3.3 | 6.1 | 16.4 | 0 | yes |
| a | WebGL2 | 6.8 | 8.4 | 6.1 | 6.7 | 6.9 | 0 | yes |
| c (bitmap) | WebGL2 | 0.9 | 27.6 | 24.7 | 14.6 | 20.9 | 53 | yes |
| c+fixed | WebGL2 | 0.9 | 161 | 153 | 160 | 149 | 3,111 | yes |
| c+fixed+target1024 | WebGL2 | 0.6 | 16.9 | 14.5 | 11 | 13 | 25 | yes |
| c+pool | WebGL2 | 6.5 | 210 | 212 | 202 | 245 | 3,100 | yes |
| c+lazy+dom+preview512+levels+slice4+fixed | WebGL2 | 0.9 | 172 | 208 | 333 | 183 | 3,945 | yes |
| c+lazy+dom+preview512+levels+slice4+pool | WebGL2 | 7.7 | 248 | 197 | 309 | 230 | 2,818 | yes |
| a | 2D | 0.4 | 0.4 | 0.2 | 0.5 | 0.3 | 0 | yes |
| c | 2D | 0.5 | 2.9 | 3.6 | 0.5 | 2.9 | 0 | yes |
| c+lazy+dom+preview512+levels+slice4 | 2D | 0.7 | 1 | 1.3 | 0.6 | 3.5 | 0 | yes |

- No context was lost on any page, and every way exported its art.
- In software frames are missed in earnest: a's live zoom swapped at gaps of 29 ms at the 95th percentile and 38 at
  most, and the composite c, which redraws only as a level is crossed, missed none.
- The fence alone in software: a clear of 23 canvases waits 2.1 ms (4.3), so there the draws themselves are the cost.

### What is still open

- Hiding the page and coming back, which the DevTools protocol could not do: a tab switched by a person, or a window
  minimized from outside the browser.
- Firefox (later, the owner's word), Safari and macOS's Metal (no Mac here), Linux's Vulkan, and a display faster than
  60 Hz.
- The fixed target at 2,048 without slices: slices cost the target a picture each, and one settle in one took 5.6 to
  8.1 ms at 4,096.

## What it says

- **c still wins on WebGPU**: no cap at any count, a pan draws only what comes into sight, every phase keeps 60 Hz, and
  memory is bounded by the window. It needs viewport virtualization to stay bounded, and a device shared by many canvases,
  each configured with premultiplied alpha, which `src/gpu` does not yet offer (0008 holds one device per canvas).
- **Read from the display's swaps, c missed no frame at 500 frames** (moonglass-71). Its settle comes under 10 ms a
  frame when drawn a few layers a frame, and the zoom-out's memory spike goes once layers coming into sight are drawn
  small until the settle. Lazy contexts and a virtual DOM bought nothing measurable up to 250 frames.
- **c's WebGL2 rung needs another way to hand pictures over.** Resizing one context per layer and transferring a bitmap
  is 2 to 3 frames late on a real GPU. To try next: a target of a fixed size drawn into and copied out cropped, or a pool
  of at most 16 contexts lent to the layers in sight, or way a's plane for frames whose layer lies under all their HTML.
- **The fixed target is that way** (moonglass-71): on D3D11 and OpenGL it settles in 4 to 8 ms and, with levels and a
  target of 2,048, zooms live in 9 to 15 ms with a handful of vsyncs missed over a whole page, its memory flat over the
  board. The pool of contexts misses hundreds and is out.
- **b is out**: WebGL2 keeps 16 contexts, and D3D12 runs out of memory making devices past about 64.
- **a** stays the cheapest per frame and keeps its fault: a layer can never lie between two pieces of HTML.
- **d** gains nothing c lacks and forbids a mixed frame.

## The recommendation

**`FrameCanvas` takes way c on WebGPU, virtualized**: each GPU layer a `<canvas>` inside its frame's HTML, in its
z-order, configured from one device as it comes into sight with premultiplied alpha and unconfigured as it leaves. A pan
moves the page and draws only what comes into sight; a zoom scales the old pictures, draws a layer coming into sight at
most 512 pixels a side, and redraws those in sight 150 ms after it rests, the largest first, at a scale held to
half-octave steps (moonglass-71), as many a frame as are guessed to fit in about 8 ms rather than four
(moonglass-137, `src/core/settling.ts`; `+budget8` in the harness). Selection, snapping (`core/snapping.ts`) and undo stay the board's data, and
an export draws a frame's HTML with each layer put in as a picture in its place, the clone given back its fields'
values, its scroll, its blobs and every stylesheet. The WebGL2 rung draws through one context into a target of a fixed
size, 2,048 a side, and copies each picture out cropped into its layer's 2D canvas, a settle in one frame rather than in
slices (the target's picture counted in a slice's fixed cost, so the budget slices it only where it runs long); a layer
larger than the target is drawn only where it is seen, in pieces of the target's side one pixel for one, each under a
scissor of its own (moonglass-137, `src/core/pieces.ts`). The 2D canvas stays the last rung. Way a is kept for what lies under a whole board.
