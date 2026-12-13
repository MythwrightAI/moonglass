# 0023: The visual layer ArgoFab built is lifted into moon glass

## Status

accepted

## Date

2026-12-13

## Context

The owner said (2026-12-13): "moonglass should essentially handle 99% of what needs to be done with the visual layer."
ArgoFab, the first app on moon glass, had built for itself parts any editor wants: Help and settings as a dialog with
sections registered by name, a glass tooltip, a row of choices whose mark glides, a fixed slide stage with a slow
crossfade, and a glass composer of whole-pixel sizes. Each lived in ArgoFab (`ui/help.tsx`, `modal.tsx`, `tips.tsx`,
`glide.tsx`, `carousel.tsx`, `views.css`), to be taken up by moon glass.

## Decision

- **Dialogs are a registry** (`app.dialogs`, `src/core/dialog.ts`), in the style of drawers
  ([0011](0011-drawers-a-side-menu-every-app-gets.md)): a dialog registered by name is given its command
  (`dialog.<id>`) and key; sections are registered into it by name; `Workbench` draws the open one. `Dialog` draws one
  for state the app keeps.
- **The kit has one tooltip** (`tooltip()`, `<Tips />`, `tipPlace`): after 400 ms, by presence, beside its thing and
  flipped at the window's edges, the key as a chip. The kit's own parts use it; none carries a native `title`.
- **A row of choices has one gliding mark** (`Glide`, `glideTo`, `glides`): `Segmented` and an immediate panel's
  choices; ← → choose.
- **The slow motion is a token** (`--mg-motion-slow`, 560 ms, `cubic-bezier(0.65, 0, 0.35, 1)`), and `SlideStage` a
  fixed stage that crossfades and drifts by it, retargets on rapid input and makes a far jump one move.
- **The composer has a glass look** (`look="glass"`): whole-pixel sizes (17 px words on a 26 px line, one line 38 px),
  its letters on the line's middle for the page's font, a scrollbar only once full. Its corners are 14 px
  (`--mg-radius-glass`): the owner's explicit exception to square corners
  ([0021](0021-corners-nearly-square.md)), for this pane of glass alone.

## Reasons

- The owner's word; and an app's parts that any app would want are the kit's to keep, tested once and themed by the
  tiers and looks, rather than written again by each app.
- Each keeps the kit's rules: registered by name with its key (0005), by presence (0009), drawn by the tiers (0008).

## Alternatives considered

- **Leaving them in ArgoFab as examples.** Every other app would copy them, and they would drift apart.
- **A tooltip as each component's own.** One for the page keeps one rest, one look and one set of dismissals.

## Consequences

- ArgoFab takes these up in place of its own; its `addHelpSection` becomes `app.dialogs.addSection`.
- `docs/parts.md` is the guide, each part with its API; `test/kit.mjs` checks them in the browser beside each pure
  part's tests.

## Where it lives

- `src/core/dialog.ts`, `src/core/tooltip.ts`, `src/core/glide.ts`, `src/core/stage.ts`, `letterShift` in
  `src/core/compose.ts`; `src/preact/dialog.tsx`, `tooltip.tsx`, `glide.tsx`, `stage.tsx`, `composer.tsx`;
  `src/styles/dialog.css`, `tooltip.css`, `stage.css`, the glass in `composer.css`; `demo/help.tsx`.
