# 0050: A check waits for what it names, timed from the page's own press and frames

## Status

accepted

## Date

2026-12-13

## Context

`test/inspect.mjs` failed one copy in three when three ran at once, each time on another step: "Esc lets it go", "a
click on empty space lets it go", "the label keeps 12 px off the content". Crowded in six copies with every frame, press
and phase of the display stamped in the page, the page drew a frame every 100 to 400 ms (SwiftShader's WebGPU at twice
the pixels, eight processors shared). The display did what it says: a press set `leaving` at once and `none` once its
220 ms had passed in its frames. The check waited a fixed 300 or 400 ms from its own round trip, then looked, and a
frame 300 ms late was taken for a display that stayed. Nothing of the bubbles page changed in 0.29.0; the machine was
busier.

## Decision

A browser check waits for the state it names (the phase, the element, the figure), never for a fixed while, and holds
the part to its own time measured in the page: from the press as the page heard it (stamped in a capturing listener) to
the frame the state is seen in, allowed the part's duration and two of the longest frame gaps seen meanwhile. The
inspector's check waits so for `locked` (160 ms) and `none` (220 ms).

## Reasons

- A fixed wait measures the machine, not the part: too short under load, and a slow part hidden when the machine is
  quiet.
- Timed from the page's own press and frames, the check fails a display that keeps its phase past its duration however
  slow the frames, and passes one that keeps time however busy the machine.

## Alternatives considered

- **Longer fixed waits.** That loosens the check and still races a busier machine.
- **Fewer copies at once.** The full check runs three at once on purpose: a fault that shows only under load is a fault.
- **A display that leaves on a timer instead of in frames.** It draws in the layer's frames by rule (0010); a timer
  would not change what is drawn, only what is said.

## Consequences

- Six copies of `test/inspect.mjs` at once pass eighteen times out of eighteen; the label check reaches all six
  bubbles nearest the content, where it reached two.
- A new check of anything that moves in frames waits the same way.

## Where it lives

- `test/inspect.mjs` (`settled`, `SNAP_MS`, `LEAVE_MS`); `src/backdrop/hud.ts`, whose times they mirror.
