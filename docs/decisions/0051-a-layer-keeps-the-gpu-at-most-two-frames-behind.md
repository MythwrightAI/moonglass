# 0051: A layer gives the GPU no frame while two of its own are unfinished, and lets a device go once its frames are done

## Status

accepted

## Date

2026-12-13

## Context

`test/remount.mjs`'s WebGL2 step "put up again from inside the Settings dialog" failed in every copy when three ran at
once, and passed alone. Every frame, press and state of the page was stamped, and Chromium's trace was read:

- The layer gave the GPU a frame every 33 ms however far behind it was. Fences put in each frame of its context showed
  SwiftShader 0.6 s behind with the layer alone and 1.3 to 1.6 s behind with the dialog open; alone, 17 ms.
- When the layer was taken down, its context went when the page's garbage was collected. The GPU process then spent
  1.2 to 1.4 s in `ContextVk::finishImpl`, waiting for that backlog. The new layer's `CreateViewCommandBuffer` waited
  behind it, and no frame of the page was shown for 1 to 2 s.
- Bounded and let go after its frames, the layer was up in about 150 ms except after a tier change. For about a second
  after flat and back to full, the page's own composition kept the GPU 0.5 s behind, which a style sheet with no
  transitions did not do. That is the page's work, not the layer's.

## Decision

- Each rung's device says when a frame's work ends (`fence()`) and how many marked frames the GPU has not finished
  (`inFlight()`). WebGL2 uses `fenceSync`, read without waiting; WebGPU uses `onSubmittedWorkDone`; the 2D canvas has
  none.
- The layer marks each frame it draws, and draws no frame while two of its frames are still on the GPU (`mayDraw`). It
  asks again on the next frame and counts what it skipped (`waited` in its stats, with `inFlight`).
- A device the layer lets go is disposed once the GPU has finished its frames, or after two seconds (`letGoNow`). A
  WebGL2 context is then lost on purpose (`WEBGL_lose_context`), not left to garbage collection.
- `test/remount.mjs` holds the layer to its own frames, not the machine's time. After being put up, its device is had
  within a second; in every page frame where one of its frames was due, it draws one or is held for the GPU; and the
  GPU is never given a third frame. Three copies at once: device had in 20 to 30 ms, none due and not drawn, and
  WebGL2's first four frames in about a second, 22 to 43 of the page's frames held for the GPU.

## Reasons

- A GPU slower than the frames asked of it (a weak GPU, or one busy with the page's own composition) falls further
  behind each frame. Everything else on it waits behind the backlog: the page's own frames, a context made or let go,
  and a read.
- Two frames keep a fast GPU busy, so one that finishes in time loses no frame; the 2D canvas has no queue to wait on.
- Letting go after the frames moves the GPU process's wait off its main thread, which serves every context of the page.

## Alternatives considered

- **One frame in flight.** A fence is heard only between tasks, so a GPU that finishes in time may be heard a frame
  late, and the layer would draw at half its rate.
- **Measuring the GPU's time (`measure`) and lowering the rate.** A frame's time on the GPU does not show how much work
  waits in front of it, and the measuring costs frames of its own.
- **A longer wait in the check.** The page showed no frame for up to two seconds: a person would have seen it.
- **Fewer transitions after a tier change.** That is the page's composition, not the layer's, and an app's own style
  sheet does the same. The check's dialog step stays after the tier change and passes within its second.

## Consequences

- `Device` has `fence()` and `inFlight()`, and an app's own device or a test's stand-in implements them.
- The layer's frame rate is now what the GPU can finish, at most the pace's rate. `waited` says how often it held back.
- The device a layer lets go lives up to two seconds after it is taken down; the canvas is gone from the page at once.

## Where it lives

- `src/core/backdrop.ts` (`IN_FLIGHT`, `mayDraw`, `LET_GO_WITHIN_MS`, `letGoNow`), `test/backdrop.test.ts`;
  `src/gpu/types.ts`, `webgl2.ts`, `webgpu.ts` and `canvas2d.ts` (`fence`, `inFlight`), `test/gpu.test.ts`;
  `src/backdrop/layer.ts` (`letGo`, the frame's check, `waited`, `inFlight`); `test/remount.mjs`.
