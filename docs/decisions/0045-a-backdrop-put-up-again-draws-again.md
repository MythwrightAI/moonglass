# 0045: A backdrop put up again draws again: a failed or soon-lost device takes the rung below, and presence wakes a rest

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab, on the owner's Windows machine with a real GPU: turning the background off (Turn off animations, or
Background None) and on again left no bubbles. ArgoFab takes `<Backdrop>` down and puts it up again on the app's frame
loop. Its headless probe could not show it (WebGPU had no adapter there), nor could moon glass's, on SwiftShader's
WebGPU, WebGL2 or the 2D canvas: put up again plainly, the layer drew each time. Reading the layer found three ways it
could end drawing nothing for good, each shown by a check that fails on the layer of 0.28.0:

- a device that could not build the scene: the layer said `none` and never tried again;
- a device lost at once: the layer asked the same rung again, and again, drawing nothing in between;
- a layer put up while `document.hasFocus()` said no (an embedded view, a window that tells no focus): it began its
  rest clock at once, rested after `restAfterBlur`, and only a `focus` event, which may never come, woke it.

A real GPU can lose a device had just after another was let go, which a software one does not; the first two fit the
owner's report best. Which of them it was on that machine is not known from here.

## Decision

- A device that cannot build the scene is let go, and the ladder is climbed again from the rung below, on a canvas of
  its own (a canvas that took one kind of context takes no other).
- A device lost within two seconds of being had is let go, and the rung below taken the same way; one lost later is had
  again on its own rung once it can be, as before.
- A press, a key, a wheel or a touch anywhere on the page wakes a layer resting for want of focus, as `focus` does.
- `test/remount.mjs` holds it: on every rung, put up again three times, after calm motion and the flat tier, and from
  inside a dialog with the keyboard in it, drawing (frames going up, bubbles moving) within a second each time; on
  WebGPU, every device lost at once, and one that cannot build the scene; and a layer put up with no focus said.

## Reasons

- A rung that failed once on a page is likely to fail again there; the rung below draws the same scene, a little less
  finely, at once.
- The person pressing or typing on the page is the surest sign they are there, whatever the window says of its focus.

## Alternatives considered

- **Asking the same rung again after a pause.** It may draw nothing for as long as the pause, and again each time.
- **Keeping one device for the page across mounts.** A device the app turned off is let go on purpose (no layer, no
  frames, no device kept, as ArgoFab's Turn off animations asks), and a kept one may be the very one the system lost.

## Consequences

- `BackdropHandle.canvas` is the canvas drawn now, which may be a new one after a step down.
- The bubbles demo has Background none (its knobs, and Settings by Ctrl+,) on the page's one frame loop, as an app has.

## Where it lives

- `src/backdrop/layer.ts` (`stepDown`, `LOST_SOON_MS`, `HERE`); `demo/bubbles/main.tsx`; `test/remount.mjs`.
