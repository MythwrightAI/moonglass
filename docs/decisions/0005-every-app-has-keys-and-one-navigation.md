# 0005: Every app has keys for everything, and one way to zoom, pan and drag

## Status

accepted

## Date

2026-12-11

## Context

The owner said (2026-12-11): "we need to make sure we have hotkeys for every app we ship via ArgoFab, one that's
really important here is zoom / pan / drag". Until then each app built on moon glass bound its own keys, if any, and
each surface (Motorworks' three.js viewport, Darkroom's photo, the demo's line) zoomed and panned its own way, or not
at all. ArgoFab took the same rule for its own panel (its decision 0016).

## Decision

- **Every app is given the navigation keys and gestures by default**, for any surface that zooms and pans (a
  three.js viewport, a canvas, a page or board in the DOM): Ctrl/Cmd with `+`/`-` (and `=`/`-` alone in a surface),
  Ctrl/Cmd and the wheel, a trackpad's pinch and two fingers on a touch screen zoom about the pointer; `0` (or `!`,
  Shift+1) fits, `1` is 100%, `F` frames the selection; Space held and a drag, a middle drag, the wheel or two fingers
  pan; a press on something that moves drags it, the arrow keys nudge it (Shift for ten) or pan where nothing is
  selected, Alt and an arrow always pans; Esc calls a drag off. The keys are commands bound in the built-in layer in
  the context `navigable`, so a person rebinds them in their own layer, and they show in the palette and the sheet.
  `nav/controller.ts` hears the gestures; a surface offers a `NavTarget`.
- **Every command has keys, or is marked palette-only.** `app.unreachable()` names those that have neither; an
  app's check holds it to none (moon glass's frame check does, for its demo and starter).
- **`?` opens a shortcuts sheet** built from the registries, grouped by where keys are heard and searchable.
- **The tab keys** (Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PgUp/PgDn, Ctrl+W) are built in too; browsers keep them for their
  own tabs, so Alt+PgUp/PgDn work everywhere beside them.

## Reasons

- The owner's word, quoted above.
- One set of keys and gestures across every surface of every app is what people learn once; registered as commands
  they are rebindable and visible, as Mythwright's are.

## Alternatives considered

- **Each app binds its own navigation.** What was there before: different keys in every app, and some with none.
- **Keys anywhere, not only in a surface.** Plain `0`, `1`, `=` and the arrows would take keys a table, a tree or a box
  needs; held to the surface the person is in, they leave those free.

## Consequences

- A surface that zooms or pans calls `navigate(app, element, target)` (or uses `ZoomArea` or `threeSurface` with
  `app`), and never hears the wheel or a pinch itself.
- A new command is bound in a keymap, or marked `paletteOnly` on purpose.
- Space no longer plays the demo's line in a viewport: there it is the hand that pans.

## Where it lives

- `src/core/navigate.ts`, `src/nav/`, `src/core/commands.ts` (`commandsWithoutKeys`), `src/core/app.ts` (the
  built-ins, `unreachable`), `src/preact/shortcuts.tsx`; `test/round4.test.ts`, `test/frames.mjs`.
