# 0059: A framed stage measured from the page: the first line from above it, the foot held, the nav between, a page-wide foot and margin

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab moved its interview's carousel onto the framed `SlideStage` (decision 0052) and listed what it still drew with
CSS of its own. Its first line stands under the header's pill, not at a share of the stage. Its field must not move as
a remark under it comes and goes. Its ‹ and › keep a page margin and stand midway between the first line and the
field. Its field is as wide as the page. Two faults came with the list: a question drawn on a slide already fitted was
set at 0.86 of 1em, and a grid in a slide had to stop its arrows reaching the stage. Making the demo's choices found a
third: the kit's `Segmented`, inside a form, submitted it.

## Decision

- `firstLine: { share, gap, from }` measures the first line from the page: the lower of a share of the window and a
  gap under an element above the stage, in pixels on the frame, measured again as they change.
- `upper` holds the upper part's height, so the foot's top never moves. `navAt: 'between'` and `footWidth: 'page'` are
  options of the frame. The `page-margin` token keeps a margin outside ‹ and ›.
- `display-min` and `display-vw` join `display-max` as tokens of `.mg-display`'s clamp.
- `FitText` reads its own size at every level; the stage leaves a press a slide's part answered; every button of the
  kit says `type="button"`.

## Reasons

- Each was a value an app tunes by eye or a place it measures from, which decision 0052 puts in the kit's tokens and
  props, so an app keeps no CSS of its own against the kit's.
- A field that moves under the pointer as a remark appears is a slip waiting to happen; holding the upper part is the
  plainest way to keep it still.
- A part that answered a key says so with `preventDefault`; the kit's global keys already honour it, and the stage now
  does too.

## Alternatives considered

- **Leaving each to the app's CSS.** ArgoFab would keep overriding the kit's variables, and a change of the kit's
  layout would break it unseen.
- **The first line by CSS alone (anchor positioning).** Not in every browser the kit runs in, and it cannot take the
  lower of two references.
- **A foot of a fixed height.** What is under the field varies; the upper part's height is what must be held.

## Consequences

- A stage given `firstLine` sets its first line in pixels from script, measured on resize and as tokens apply; one
  without it keeps the CSS of decision 0052.
- The kit has three more tokens, shown by the demo's Layout.
- A button the kit draws never submits a form it stands in.

## Where it lives

- `src/core/stage.ts` (`firstLineAt`, `stageHears`), `src/preact/stage.tsx`, `src/preact/fit.tsx`,
  `src/styles/stage.css`, `src/core/tokens.ts`; the kit's buttons in `src/preact/`; `test/stage.test.ts`,
  `test/framed.mjs`; `demo/tokens.tsx`.
