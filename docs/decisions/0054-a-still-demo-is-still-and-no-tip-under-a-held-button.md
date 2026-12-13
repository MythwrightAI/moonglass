# 0054: A still demo is still from its first frame, and no tooltip comes up while a button is held

## Status

accepted

## Date

2026-12-13

## Context

`test/shots.mjs` failed now and then when three copies ran at once. Ten copies at once failed in 17 of 20 runs. In each
failure the Line panel was scrolled to the bottom, or 101 px down, after the check's first press on a Segmented.

The page's own logs showed no script that scrolled or focused anything. Playwright's own log did: "element is not
stable", three times, then a retry with its forced alignment, which scrolled the panel. The page was moving under the
press. The demo's shell slid up 8 px over 700 ms as it came in (`shell-in`), even with `?still`, which a check opens so
that "nothing of the demo moves by itself". Under load the check pressed while it slid.

With the slide gone, the same crowd failed `tabs-drag` 17 times in 20. The name of a tab passed over came up as a
tooltip under the tab being dragged, the pointer having rested on it for the tooltip's 400 ms.

## Decision

- `?still` puts `data-still` on the root, and the demo's shell is in its place from the first frame.
- The kit's tooltip schedules nothing while a pointer button is held: a press or a drag in progress shows no name.

## Reasons

- `?still` promises a page that does not move by itself. A check that waits for what it names cannot also wait out an
  entrance animation it never asked for.
- A tooltip under a dragged tab names what the pointer passes, not what it holds, and covers where the tab would land.

## Alternatives considered

- **Waiting in the check for the shell to come in.** It would hide that `?still` was not still; every check opening
  the demo would need the same wait.
- **Clicking without Playwright's checks (`dispatchEvent`).** It would hide a page that moves under a press, which a
  person would meet too.
- **Hiding tooltips in the shot.** Then the drag still shows one to a person.

## Consequences

- Ten copies of `test/shots.mjs` at once pass 20 of 20.
- An app's own tooltips get the same rule for free.

## Where it lives

- `demo/main.tsx` (`data-still`), `demo/demo.css`; `src/preact/tooltip.tsx` (`over`).
