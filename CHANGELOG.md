# Changelog

What changed in moon glass, a version at a time, newest first. The version is written once, in `package.json`;
`./check` holds this file's newest heading to it. An application built on moon glass records the version it was
checked with, and its own check says when the moon glass beside it is another.

## Unreleased

- **Editor templates** (decision 0017): playable editors of a known kind to start a prototype from, registered in
  `templates` (`src/templates/`), each its data (panels, dock, options with defaults) and its parts (views, commands,
  keys, menus), drawn in a frame of the bar, its menus, a Prototype label, the palette and the `?` sheet:
  - a **video editor**: a media library of test-card tiles in bins, a preview playing the cut with transport (Space,
    J K L, the frame keys), an inspector, a timeline of V and A tracks where clips are dragged across tracks, trimmed
    at either edge, split with S and deleted, free or rippling (R), sticking to edges and the playhead (N), zoomed with
    the standard keys, and audio meters;
  - an **image editor**: a canvas zoomed and panned, seven tools by their letters (a brush and an eraser that paint,
    a marquee, an eyedropper), layers (order, visibility, opacity, blend, rename), adjustments that change the picture
    (exposure, contrast, saturation, hue, warmth, blur, vignette) with a histogram, and history;
  - a **spreadsheet**: a grid of 1,000 rows drawn only where in sight, a formula bar, sheet tabs, formulas evaluated
    across sheets, copy and paste that move references, fill, AutoSum, formats, the selection's sum, and a chart of it.
- An agent changes a template by its **options**, not its code (panels, title, accent, labels for extra commands,
  track counts, media, a document's size, sheets and cells); one that does not fit is said in a sentence and left
  out. `docs/templates.md` is the guide.
- The **layout as JSON**: `layout()`, `apply(json)`, `reset()`, `listen()`; in a frame it is posted to the page round
  it on each change, and taken back by message.
- **`node scripts/template.mjs <id> --out file.html`** writes a template as one self-contained HTML file in about a
  tenth of a second, to run in a sandboxed frame (`--list`, `--find`, `--options`, `--layout`, `--title`, `--accent`).
- Pure and tested in `src/core/`: `templates.ts` (options, layout JSON, boxes, thumbnails drawn from a layout,
  finding a template by its words), `timeline.ts` (edits free and ripple), `formula.ts` and `workbook.ts` (formulas,
  values and errors, number formats), `history.ts` (undo and redo), `imaging.ts` (layers, adjustments, histogram).
- The templates' page is built into `dist/templates/`; `test/templates.mjs` and `test/sandboxed.mjs` check them, and
  their shots are `docs/shots/template-*.png`.

## 0.5.0 (2026-12-12)

- **Bubbles flow round the page's content and never cross it** (decision 0012). The places kept clear are obstacles
  in the curl-noise field, Bridson's way: the stream function is multiplied by a smooth ramp of the distance to them
  (a signed distance field of rounded rectangles), so the flow keeps no divergence and runs along their edges. A
  bubble keeps its whole disc `clearMargin` (18 px) outside; the lift slides along an edge instead of pressing in; no
  bubble is born in the room kept; one that a moved place finds inside eases out over about a second, or fades if the
  content now covers its middle (taken away at once with calm motion).
- **Fading is off by default** (`clearAlpha: 1`); an app may still ask for it.
- `layer.clearChanged()` says the places moved, beside the read about once a second; `rectsOf(elements, pad)` makes
  the places from elements with their rounded corners, and `watchClear(layer, elements)` tells the layer when one
  changes size (`refresh()` after a new slide). Places are `{ x, y, width, height, radius }`.
- The bubbles demo keeps its question, choices, field and panel clear; `test/backdrop.mjs` checks the content is never
  crossed on every rung, and waits for the reduced tier's extra bubbles to fade instead of a fixed time.

## 0.4.1 (2026-12-12)

- **The demo's tier no longer changes by itself as it opens.** On auto, the demo drew the full look until the line's
  graphics were known (its page said `full`, and auto assumed WebGPU), then dropped to reduced on a machine without
  WebGPU half a second later, which read as `t` being undone. It now says reduced until the graphics are known.
  Crowded twenty copies at once: what looked like a choice overwritten was auto settling; a pressed `t` always held.
  `test/tiers.mjs` (several copies at once) holds it: auto never says full before the graphics are known, and `t`
  pressed while they open, or after, sets full and full holds two seconds.

## 0.4.0 (2026-12-12)

- **Drawers** (decision 0011): a side menu or a sheet over the page from the left, the right or the bottom (and from
  the bottom on a phone's width, `narrowSide`), animated by default: it slides by presence at full, fades at reduced,
  and is instant at flat or with reduced motion. Frosted glass at full where the look has glass, solid at reduced and
  flat (`--mg-drawer-*` tokens, `--look-drawer*` for a look's own). A header slot with a close button, a body that
  scrolls on its own, a footer slot (`size` sets its width, or its height at the bottom).
- **Its manners**: the keyboard goes in as it opens and back to what opened it as it closes, only after it was open (no
  ring on the button after a reload); Tab stays inside while it is modal; Esc closes it, and so does a click on its
  scrim (`scrimCloses`), a click that never reaches what is beneath. Not modal (`modal: false`): no scrim, the page
  usable beside it.
- **Registered by name**: `app.drawers.add({ id, title, side, key, … })` gives it a command `drawer.<id>` and its key;
  `<AppDrawer drawers={app.drawers} id>` draws it, `<Drawer open onClose label>` for an app that keeps its own state,
  `drawerToggle(app.drawers, id)` for its button. The rules are `src/core/drawer.ts`, pure and tested.
- **The demo and the starter have a menu**: Alt+G in the demo, Alt+M in the starter, and a Menu button on each rail;
  `test/drawer.mjs` checks both. A `menu` glyph in the kit's icons.

## 0.3.0 (2026-12-12)

- **A backdrop layer** (decision 0010): `mountBackdrop({ scene })`, or `<Backdrop scene={…} />` in Preact, puts one
  canvas over the whole viewport behind the page's content, passed through by the pointer, and draws a scene on it on
  the graphics ladder, in the app's frames (`frames`) or a scheduler of its own. It follows the page's tier and motion
  as they change: full draws everything at 30 frames a second, reduced fewer and slower at 24 with nothing popping,
  flat nothing (hidden, no frame asked for); reduced motion makes it near still at 4 frames a second. It rests while
  the tab is hidden and after 15 seconds without the keyboard (`restAfterBlur`); `fps` caps it lower.
- **Bubbles, the first scene**: `bubbles({ density, speed, hue, pops, ground, keepClear, clearAlpha, seed })`.
  Realistic soap bubbles that pop up growing from small or drift in from an edge, swirl on a curl-noise flow with a
  little buoyancy, and leave the frame, fade, or now and then pop (a torn rim and a few droplets). On WebGPU,
  thin-film interference over eight wavelengths on a swirling, draining film, a Fresnel rim, a window's highlight and
  a small one opposite, the ground mirrored and bent at the rim; on WebGL2 the same with three wavelengths and simpler
  noise; on the 2D canvas soft gradients with an iridescent rim. `keepClear` names places (a composer's field) that
  bubbles fade behind. The model is `src/core/bubbles.ts`, pure and tested; the manners `src/core/backdrop.ts`.
- **The bubbles demo** at `/bubbles/`: the scene behind a front screen with a glass composer, and a panel for the
  density, the speed, the hue and the tier (each also in the address). `test/backdrop.mjs` checks each rung, the
  tiers, reduced motion, a hidden tab and a window left, and prints what it costs; `--shots` writes
  `docs/shots/backdrop-*.png`.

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
