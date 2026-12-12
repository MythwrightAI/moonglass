# Changelog

What changed in moon glass, a version at a time, newest first. The version is written once, in `package.json`;
`./check` holds this file's newest heading to it. An application built on moon glass records the version it was
checked with, and its own check says when the moon glass beside it is another.

## 0.1.1 (2026-12-12)

- **Composer**: `end`, drawn in the send button's place, for a step that must come first (ArgoFab's Connect agent).
- **Composer**: Send is its icon in the accent with no fill behind it, lighting up a little when hovered.

## 0.1.0 (2026-12-12)

The first version, everything from the first prototype (2026-12-11) to now:

- **The core, framework-free**: registries, a dock of panels, commands with keymaps in layers and contexts, the
  palette, held keys and Shift with letters, a frame scheduler, one selection, a sim clock, easing, paths, view homes
  and visual tiers (full, reduced, flat) that degrade the look on purpose.
- **A Preact binding**: the workbench, panels in HTML with an immediate-style API, a windowed table that edits in
  place as Mythwright's tables do, a tree, a property grid, charts and sparklines, the rail and top bar, a
  transport bar a host page plays by its sim messages, tab strips and a segmented control, the shortcuts sheet.
- **Navigation for every surface** (decision 0005: keys for every app): zoom, pan, nudge and drag the same in a
  canvas, a page or a board, with the keys every app is given.
- **The composer**: Mythwright's channel composer as a kit part, with + to attach, an inline send, no focus ring
  while typing, and `mayBeEmpty`.
- **Extensions**: one module adding through the registries, file sources and settings, with Google Drive as the
  guide's example.
- **Pins**: comments pinned over any surface, a click to place, a thread at each, resolve to fold away.
- **The graphics ladder** (decision 0008): GPU primitives with native shaders falling back between technologies, an
  effect chain and its Effects view, checked on every rung; three.js for 3D.
- **The starter and the demos**: a vehicle factory demo, the Motorworks and Darkroom rounds that shaped the kit, a
  frame check of the built demo, and tab shots in every look.
