# Web engines for the desktop window: the experiment

moon glass's apps run in a desktop window that wraps the system's web view (decision 0049): WebView2 on Windows,
WebKitGTK on Linux, WKWebView on macOS. The owner asked whether the system web view should stay the default, or
whether a window should bring a Chromium of its own. This page says what was measured on 2026-12-13 and what the data
supports, and how sure each answer is. The scripts are in `experiments/engines/`, and `run.py`'s head says how to run them.
The raw runs are in `experiments/engines/results/2026-12-13.jsonl`, with their medians beside them.

**Status: partial.** The owner's word was to focus on Windows. The first headed WebView2 run opened a window on the
owner's desktop while they were using it. After that, every run that shows a window there was stopped. **The headed
Windows comparison is pending the owner's go-ahead**: WebView2 in `moonglass-window.exe` against a bundled Chromium in a
window of its own, at the display's real rate. Measured so far:

- one headed WebView2 run, finished before the stop;
- Chromium and Edge headless on the Windows host, which shows nothing on the desktop;
- the headless Chromium the browser checks use, here in WSL;
- what WebKitGTK offers, read through the window's unseen `--probe` mode.

## Summary

| | WebView2 (system) | Chromium, bundled | Edge, headless | WebKitGTK (system, Linux) |
|---|---|---|---|---|
| Engine and version | Blink, runtime 158 | Blink 149 | Blink 159 | WebKit (WebKitGTK 2.52.6) |
| How measured | headed window, 1 run | headless on Windows, 3–4 runs | headless on Windows, 3–4 runs | unseen window, features only |
| WebGPU, and the rung moonglass takes | yes (NVIDIA) → WebGPU | yes (NVIDIA) → WebGPU | yes (NVIDIA) → WebGPU | no → WebGL2 |
| Effects' pixel table | 8/8 on WebGPU | 8/8 on each rung | 8/8 on each rung | not run (no frames unseen) |
| Start: to navigation / first paint / interactive (ms) | 448 / 732 / 2,006 | 311 / 847 / 1,597 | 263 / 798 / 1,434 | – |
| Demo at rest: working set / private (MB) | 546 / 540, 7 processes | 656 / 606, 9–10 processes | 970 / 786, 16 processes | – |
| Bubbles running: working set / private (MB) | pending | 613 / 494 | 898 / 572 | – |
| Frame gaps, bubbles: median / p95 / p99 (ms) | pending | 16.7 / 16.8 / 16.9 | 16.7 / 16.8 / 16.9 | – |
| What moonglass uses that is missing | nothing | nothing | nothing | 7 of the 33 checked (below) |
| Size on disk | 1.2 MB program + the system's runtime | about 416 MB unpacked (a test build) | – | the system's library |

## Recommendation

**Keep the system web view (`wry`) as the default on Windows.** WebView2 *is* Chromium's engine: Blink, V8, and ANGLE
on Direct3D 11. Every capability measured was the same in WebView2 as in a bundled Chromium:

- the GPU adapter (NVIDIA, WebGPU) and the rung the ladder took;
- the effects' pixel table;
- all 33 platform features checked;
- the kit's smoke checks.

The one headed WebView2 run used no more memory than the headless Chromium, and less than Edge. A bundled Chromium
would add hundreds of megabytes to each app and leave the app to ship every engine update itself. What it buys on
Windows is a pinned engine version and nothing that was measured. *Confidence: high on capabilities. Low to medium on
start and memory:* that is one headed WebView2 run against headless baselines. On frames there is no confidence yet:
headless frames follow a 60 Hz timer, not a display.

**Linux is where a bundled Chromium would be worth it, if anywhere.** WebKitGTK 2.52 offers no WebGPU, so the ladder
takes WebGL2, which caps the line's tier at reduced. It also lacks six other things moonglass uses or could use:

- `requestIdleCallback` and `scheduler.postTask`;
- the File System Access pickers (moonglass's local files fall back to an upload and a download);
- WebGL2 in an `OffscreenCanvas`, which a worker-drawn canvas would need;
- `EyeDropper`, and long-task timing.

An editor whose work needs WebGPU would need a bundled Chromium on Linux. One that runs on WebGL2 does not. *Confidence:
high on what is missing (read from the engine). No measure yet of WebKitGTK's speed or memory:* WSLg windows show on the
owner's Windows desktop, so none was opened. Dedicated Linux trials wait for the owner's Linux machine.

**macOS was not tested**: no Mac can be reached from here. WKWebView is Safari's engine, which has offered WebGPU since
Safari 26. It is expected to lack the File System Access pickers as WebKitGTK does. That is inferred, not measured.

## What was run

- **The host**: Windows 11 Home on an AMD Ryzen 9 7950X with 63 GB of memory. Graphics are an NVIDIA GeForce RTX 4070 Ti
  and AMD integrated graphics. WSL2 (Ubuntu) runs on the same machine. Its load was 20 to 30 on 32 processors
  throughout (other work was running), which slows the WSL figures.
- **The pages** are a copy of `dist/` (moonglass 0.35.1), served on `127.0.0.1` from WSL. Windows reaches it through WSL's
  forwarding of localhost, which costs about 30 ms for the largest file (`main.js`, 414 KB). The start tables give when
  the document and the last file arrived, so the network's part can be told apart. A copy served by the window's own
  `--dist` would be faster on Windows.
- **Scenarios** (`run.py`):
  - `demo`: the kit's demo, at rest for 5 s, then the effects' pixel table and the smoke checks;
  - `demo-webgl2`, `demo-canvas2d`: the same with the rung forced;
  - `bubbles`, `flowers`: the backdrop, with `restafter` raised so it never rests;
  - `video`: the video editor template playing;
  - `image`: the image editor template, panned and zoomed by a wheel event every frame.
- **Start** is timed from the engine's process starting to the page's moments. On Windows that start is the time the
  system gives the process; on Linux it is when the process was spawned. Both are read on the clock of the machine
  the engine runs on. "Interactive" is when the page's app is up (the demo's line or the backdrop has its rung, or the
  template is mounted), then two frames.
- **Memory** is the whole process tree. On Windows that is the working set and private bytes, which count shared pages
  in each process. On Linux it is RSS and PSS, where PSS shares them out.
- **Frames** are the gaps between `requestAnimationFrame` calls over 6 s, with the page's own figures beside them:
  - for the backdrop, the layer's frames drawn a second against its cap of 30, and its script time a frame;
  - for the templates, `app.frames`' mean cost.
- Every run had a fresh profile and was closed by its process id. Afterwards none of its processes was left.

## Start (ms from the process starting; median of runs)

| engine | page | runs | to navigation | to first paint | to interactive | document fetched (ms after navigation) | last file fetched |
|---|---|---|---|---|---|---|---|
| WebView2, headed | demo | 1 | 448 | 732 | 2,006 | 21 | 292 |
| Chromium, headless, Windows | demo | 4 | 311 | 847 | 1,597 | 111 | 477 |
| Chromium, headless, Windows | bubbles | 3 | 249 | 845 | 1,057 | 97 | 157 |
| Chromium, headless, Windows | video | 3 | 213 | 394 | 894 | 90 | 107 |
| Chromium, headless, Windows | image | 3 | 251 | 459 | 869 | 97 | 158 |
| Edge, headless, Windows | demo | 4 | 263 | 798 | 1,434 | 198 | 397 |
| Edge, headless, Windows | bubbles | 3 | 252 | 972 | 1,335 | 221 | 378 |
| Edge, headless, Windows | video | 3 | 264 | 437 | 1,046 | 190 | 205 |
| Edge, headless, Windows | image | 3 | 255 | 454 | 709 | 195 | 323 |
| Chromium, headless, WSL | demo | 3 | 82 | 330 | 659 | 228 | 279 |
| Chromium, headless, WSL, WebGPU flags | demo | 3 | 54 | 246 | 878 | 184 | 207 |

On Windows, the demo's interactive time is mostly the page itself. It loads its modules, opens a GPU device for the line
and draws it; the 3D view's renderer compiles behind its first frames. A headed window adds the window and its web
view to the start: WebView2 reached its first navigation 137 ms after the bundled Chromium's headless median, from
one run.

## Memory (MB, the whole process tree; median of runs)

| engine | page | runs | processes | working set | private | RSS | PSS |
|---|---|---|---|---|---|---|---|
| WebView2, headed | demo at rest | 1 | 7 | 546 | 540 | | |
| Chromium, headless, Windows | demo at rest | 4 | 9–10 | 656 | 606 | | |
| Chromium, headless, Windows | bubbles running | 3 | 10 | 613 | 494 | | |
| Chromium, headless, Windows | flowers running | 3 | 10 | 598 | 483 | | |
| Chromium, headless, Windows | video playing | 3 | 9 | 542 | 375 | | |
| Chromium, headless, Windows | image panned | 3 | 10 | 517 | 449 | | |
| Edge, headless, Windows | demo at rest | 4 | 16 | 970 | 786 | | |
| Edge, headless, Windows | bubbles running | 3 | 16 | 898 | 572 | | |
| Edge, headless, Windows | video playing | 3 | 16 | 854 | 514 | | |
| Chromium, headless, WSL | demo at rest | 3 | 7 | | | 545 | 173 |
| Chromium, headless, WSL | bubbles running | 3 | 7 | | | 585 | 194 |
| Chromium, headless, WSL, WebGPU flags | demo at rest | 3 | 7 | | | 771 | 408 |

The demo at rest holds more than the backdrop pages, since it is a whole editor: tables, a graph, a 3D view and the
effects. Edge runs services of its own beside the page, with 16 processes against Chromium's 9 or 10. Edge's figures
show what an app shown in Edge would cost, not what Blink costs.

## Frames (gaps between frames in ms; median of runs)

| engine | page | runs | fps | median | p95 | p99 | worst | gaps over 33 ms | the page's own |
|---|---|---|---|---|---|---|---|---|---|
| Chromium, headless, Windows | bubbles | 3 | 60 | 16.7 | 16.8 | 16.9 | 17.4 | 0 | WebGPU at full; 30 drawn a second; 0.3 ms script a frame |
| Chromium, headless, Windows | flowers | 3 | 60 | 16.7 | 16.8 | 17.0 | 17.5 | 0 | WebGPU at full; 30 drawn a second; 0.4 ms |
| Chromium, headless, Windows | video | 3 | 60 | 16.7 | 16.8 | 16.8 | 16.9 | 0 | 0.5 ms a frame; Space plays |
| Chromium, headless, Windows | image | 3 | 60 | 16.7 | 16.8 | 16.9 | 16.9 | 0 | 0.1 ms a frame; 46 zoom levels passed |
| Edge, headless, Windows | bubbles | 3 | 60 | 16.7 | 16.8 | 16.9 | 16.9 | 0 | WebGPU at full; 30 drawn a second; 0.3 ms |
| Edge, headless, Windows | flowers | 3 | 60 | 16.7 | 16.8 | 16.9 | 18.6 | 0 | WebGPU at full; 31 drawn a second; 0.4 ms |
| Edge, headless, Windows | video | 3 | 60 | 16.7 | 16.8 | 16.8 | 16.9 | 0 | 0.5 ms |
| Edge, headless, Windows | image | 3 | 60 | 16.7 | 16.8 | 16.8 | 16.9 | 0 | 0.1 ms |
| Chromium, headless, WSL (SwiftShader) | bubbles | 3 | 60 | 16.7 | 16.8 | 16.8 | 16.8 | 0 | WebGL2 at full; 29 drawn a second; 0.3 ms |
| Chromium, headless, WSL, WebGPU flags | bubbles | 3 | 46 | 16.7 | 49.9 | 50.1 | 66.7 | 24 | WebGPU on SwiftShader; 21 drawn a second |
| Chromium, headless, WSL, WebGPU flags | flowers | 3 | 59 | 16.7 | 16.8 | 33.3 | 33.4 | 1 | WebGPU on SwiftShader; 27 drawn a second |

What this does and does not show:

- moonglass's work per frame is a small part of a frame on this machine, under a millisecond of script throughout.
  The backdrop keeps its cap of 30 a second on the GPU.
- Headless Chromium paces frames by a timer at 60 a second, not by a display, so these say nothing of vsync, the
  compositor or presenting on a real screen. That is exactly where WebView2 and a bundled Chromium might differ:
  pending.
- WebGPU on SwiftShader (software) drops the bubbles to 21 drawn a second, with a gap over 33 ms on a quarter of
  frames. That machine is CPU-only; without the flags it takes WebGL2 and keeps 60.

## Graphics and the effects' pixel table

| engine | navigator.gpu | WebGPU adapter | WebGL2 renderer | the demo's line took | pixel table (rung: rows held) |
|---|---|---|---|---|---|
| WebView2, headed | yes | NVIDIA (Lovelace) | ANGLE, RTX 4070 Ti, Direct3D 11 | WebGPU, full | WebGPU 8/8 |
| Chromium, headless, Windows | yes | NVIDIA (Lovelace) | ANGLE, RTX 4070 Ti, Direct3D 11 | WebGPU, full | WebGPU 8/8; WebGL2 8/8; 2D 8/8 |
| Edge, headless, Windows | yes | NVIDIA (Lovelace) | ANGLE, RTX 4070 Ti, Direct3D 11 | WebGPU, full | WebGPU 8/8; WebGL2 8/8; 2D 8/8 |
| Chromium, headless, WSL | yes, but no adapter | – | ANGLE, SwiftShader (Vulkan) | WebGL2, reduced | WebGL2 8/8; WebGL2 8/8; 2D 8/8 |
| Chromium, headless, WSL, WebGPU flags | yes | SwiftShader (a fallback adapter) | ANGLE, SwiftShader | WebGPU, full | WebGPU 8/8; WebGL2 8/8; 2D 8/8 |
| WebKitGTK, unseen | no | – | says "Apple GPU" (masked) | – | – |

Every engine's shaders met the kit's one table of pixel expectations (`examples/effects/expect.ts`) on every rung it
offered. No rung drew differently in one engine than in another.

## What each engine offers

Each line is read in the page (`probe.ts`): yes where every engine had it, and the differences named.

- **In every engine**:
  - CSS: `backdrop-filter` (unprefixed), `:has()`, `color-mix()`, `oklch()`, container queries, `@property`, anchor
    positioning, `text-wrap: balance`, `field-sizing`, nesting;
  - elements and APIs: view transitions, `popover`, `<dialog>`, `OffscreenCanvas`, WebCodecs' `VideoDecoder`,
    `CompressionStream`, `Intl.Segmenter`, coalesced pointer events, module workers;
  - storage and timing: `localStorage`, IndexedDB, the clipboard API, paint timing and largest contentful paint.
- **Missing in WebKitGTK only**:
  - WebGPU;
  - `requestIdleCallback` and `scheduler.postTask`;
  - the File System Access pickers;
  - WebGL2 in an `OffscreenCanvas`;
  - `EyeDropper`, long-task timing and `performance.memory`.
- **In none**: cross-origin isolation (no page asked for it), so no `SharedArrayBuffer`.

## Quirks found

- **Nothing broke in any Blink engine.** The kit's smoke checks passed in each:
  - every command has keys;
  - the palette opens by its command and by Ctrl+K as the page hears it, and Escape closes it;
  - Space plays the video template;
  - the wheel pans and zooms the image template.

  No page threw, rejected or logged an error.
- **WebView2 lets a page write to the clipboard without a press.** A browser tab refuses that. The probe's one write put
  the word `engines` on the owner's clipboard during the headed run, and the probe no longer tries. An app in the
  window can therefore reach the clipboard more freely than in a tab. A clipboard write should stay behind a press
  in moonglass's own code.
- **Headless Chromium in WSL offers `navigator.gpu` but no adapter** unless given SwiftShader's Vulkan
  (`WEBGPU_FLAGS`, as `src/check/browser.mjs` says). The ladder then takes WebGL2 and says why.
- **WebKitGTK masks its WebGL renderer** as "Apple GPU", so a page cannot tell software from hardware drawing there. In
  WSLg its EGL found no device driver (`ZINK: failed to choose pdev`), so its drawing here is likely software.
- **An unseen WebKitGTK view draws no frames**, so nothing waiting on a frame (the line's badge, the backdrop) comes up.
  `--probe` checks loading and the window's channel, not drawing.
- **The headless Windows browsers' pages were smaller than asked**: 1344 × 709 and 1336 × 768 for a window of
  1360 × 860, against WebView2's 1360 × 860. Their frame and memory figures are for slightly fewer pixels.

## A native GPU-drawn UI: a candidate not yet measured

A desktop client drawn natively on the GPU in Rust, with no web engine at all, is the other way a window could go. The
owner approved trying one, on GPUI (a Rust UI framework drawn on the GPU), including fetching its crates. A comparable
screen was written: the bubbles front screen with 40 drifting discs, the heading and a field
(`experiments/engines/gpui/src/main.rs`). It measures its own start and frames. **It does not build for Windows from
Linux**, so it is not measured:

1. `gpui` 0.3.0's build script embeds a Windows manifest with a resource compiler
   (`x86_64-w64-mingw32-windres`). That compiler is not on this machine, and installing it needs the owner's word.
2. Behind that, its Direct3D 11 renderer compiles its HLSL shaders at build time with `fxc.exe`, which runs only on
   Windows. A release build elsewhere needs the compiled shaders brought from a Windows build. On Windows, GPUI draws
   only through Direct3D 11.

So it needs a build on a Windows machine, which is the owner's to allow; it was not pursued past this, as asked. The
screen's source has never compiled, so it may need small fixes to GPUI's API once it can be built.

**Crates fetched for it**: 266, none of them asked for by name beyond `gpui` and `gpui_platform` 0.3.0. 141 are
for Windows. 125 are for other systems, which `cargo metadata` fetched for the whole lockfile. All are permissive (MIT,
Apache-2.0, BSD, Zlib, Unicode-3.0, Unlicense, CC0) except two under MPL-2.0: `cbindgen` 0.28.0 and `dwrote` 0.11.5.
Each crate, version and licence is listed in `experiments/engines/gpui/FETCHED.md`.

## Still to run

1. **The headed Windows comparison**, when the owner says the desktop may be used. It covers WebView2 in
   `moonglass-window.exe`, the bundled Chromium as an app window and, for reference, Edge as an app window, with every
   scenario at 3 runs each. Each window is open 10 to 70 seconds and is closed by its process id. One command:
   `python3 experiments/engines/run.py --engines webview2,chromium-win,edge-win`. This gives frames at the display's
   real rate and the memory of the backdrop running in WebView2.
2. **WebKitGTK on the owner's Linux machine**: `--engines webkitgtk,chromium-wslg` there (the names are for WSLg, but
   the commands are plain Linux).
3. **GPUI**, if a Windows build is allowed: build `experiments/engines/gpui` on Windows and run it as the brief above
   says.
4. **WKWebView**, when a Mac can be reached.
