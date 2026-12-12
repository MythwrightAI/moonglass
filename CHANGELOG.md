# Changelog

What changed in moon glass, a version at a time, newest first. The version is written once, in `package.json`;
`./check` holds this file's newest heading to it. An application built on moon glass records the version it was
checked with, and its own check says when the moon glass beside it is another.

## 0.2.0 (2026-12-12)

- **Presence** (decision 0009): a thing appearing and leaving, kept in the page until it has left. `src/core/presence.ts`
  decides the phases (entering, shown, leaving, gone) and whether anything moves: the kind at full, a shorter fade at
  reduced, nothing at flat or with reduced motion. `<Presence show kind origin>` wraps one element, `usePresence(show)`
  gives the classes and style for one's own; kinds `pop`, `fade`, `scale`, `slide-left`, `slide-right`, `slide-up`,
  `slide-down`. New tokens: `--mg-motion-enter`, `--mg-motion-leave`, `--mg-motion-ease-enter`, `--mg-motion-ease-leave`.
- **Every overlay of the kit uses it**, and leaves softly however it is dismissed (Esc, a click outside, its button
  again, a choice made): the palette and the shortcuts sheet (the scrim fades, the panel pops), the list of all tabs and
  the composer's + menu (a pop from their button), a pin's dialogue (a pop from its pin). Leaving, a thing is inert. A
  click outside the palette or the sheet gives the keyboard back to what had it (`keepFocus`), as Esc does.
- The palette and the sheet come in at the presence's length (180 ms) instead of the old 420 ms rise; `mg-fade` and
  `mg-rise` are gone. A pin's dialogue on the left is placed by `translate`, not `transform`.
- **The demo's Motion view** (`Alt+M`): every kind, and a dialog and a drawer made with one `<Presence>` each;
  `test/presence.mjs` checks the phases, each dismissal, the reduced and flat tiers and reduced motion.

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
