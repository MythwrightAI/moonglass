# moon glass

*A working name, not the public one.*

moon glass is a design system for editors, and the engine of their graceful degradation. Its panels, chrome and
controls are HTML; its viewports are canvas surfaces docked among them. Every component declares three visual
tiers, *full* (glass, glows, motion), *reduced* (the same layout, lighter) and *flat* (solid and still), and moon
glass picks the tier from what the canvas reports: the graphics path it got, the headroom left in a frame, and
whether the person asked their system for reduced motion. The look degrades on purpose; the layout never does.

It is made for ArgoFab, which makes editors, and is kept apart so that others (Mythwright, a film studio)
may use it. See [docs/decisions/](docs/decisions/README.md) for why it is shaped the way it is.

## What is here

- `src/core/`: the core, plain TypeScript with no framework.
  - `registry.ts`: registries by name. An editor's views, widgets, tools, commands, keymaps and contexts are
    registered, never written into its frame.
  - `dock.ts`: the dock, a split tree with tab groups, as plain data and pure functions.
  - `commands.ts`: commands and a layered keymap (built-in, then a package's, then the person's own), presses with
    Shift kept beside Ctrl, Alt or Command (`mod+shift+z`), and held keys (a binding's `up` runs as it is let go,
    or as the window loses the keyboard).
  - `tiers.ts`: the tier chosen from the canvas's signals; the share of full resolution each tier asks of a canvas
    (`detailOf`: 1, 0.5, 0.25, also on the root as `data-detail`); the theme (`moon` or `neutral`); frame headroom
    from a frame's own work and from the gaps between frames (`FrameCost.frame`, `rest`).
  - `held.ts`: an edge held and dragged, written once a frame and told on release.
  - `windowed.ts`: a table's data through an interface, read a window at a time.
  - `immediate.ts`: panels written the way Dear ImGui's are, `panel("Line", ui => { ui.slider("speed", 0, 10) })`.
    A slider rounds to its step, resets on a double click (to `reset`, else `init`), and says when it is let go
    (`ui.released("speed")`, or a `released` callback), where an editor makes its undo step.
  - `app.ts`: one editor's registries and dock held together. A tool registered gets a `tool.<id>` command and its
    key; `app.useTool` and `app.tool` choose and read it. `app.enter(context)` and `leave` put the app in a context
    (cropping, inspecting): its keys are heard, and views that name it in `forward` come forward.
- `src/canvas/ladder.ts`: the graphics ladder as a part of the kit: `climb(make, { webgpu, webgl2, canvas2d },
  asked)` takes the first of the app's renderers that opens and says why each rung above was passed; `askedPath`
  reads `?path=`; `openGpu` opens WebGPU on a canvas; `checked` builds what WebGPU may refuse in an error scope, so
  a refused shader goes on down the ladder instead of leaving a black canvas.
- `src/preact/`: the first binding: the dock in HTML, tab drag, held edges, the command palette, immediate panels,
  the windowed table, keys (held keys too), and `ToolStrip`, drawn from the tool registry.
- `src/styles/`: the tokens, the components' styles, a rule per tier (`tiers.css`), and the neutral theme
  (`neutral.css`, on `data-theme="neutral"`: grey surfaces, no glow or backdrop on any tier).
- `demo/`: a vehicle factory, laid out as Mythwright is, with an assembly line in the viewport.
- `test/`: the core's tests, run by node's own test runner.

## Build, serve and try it

Nothing is installed here. Until moon glass is allowed dependencies of its own, it **borrows esbuild, TypeScript,
preact and the type declarations, read only, from Mythwright's client checked out beside this repository**
(`../mythwright-app/ui/node_modules`). Set `MOONGLASS_NODE_MODULES` to point at another `node_modules` that has them.

```sh
./build          # bundles the demo into dist/
./serve          # builds, then serves dist/ on http://127.0.0.1:7791 in the background
./serve --stop   # stops it (its process id is kept in .serve.pid)
./check          # the gate: the ledger, sizes, the budget, the type check and the tests
```

A short frame check drives the built demo in a headless Chromium (it needs a browser, so it is not part of
`./check`): a paused line asks for no frame, each tier is drawn when chosen, the table keeps at most 200 rows in the
page. `BROWSER` names a Chromium binary (the newest Playwright headless shell is used otherwise), and `BROWSER_LIBS`
directories of shared libraries it needs.

```sh
./serve && node test/frames.mjs
```

Open <http://127.0.0.1:7791>. From Windows with this checkout in WSL, open the same address in a Windows browser:
WSL forwards localhost. Add `?path=webgl2` or `?path=canvas2d` to the address to start the viewport lower on the
graphics ladder.

What to try:

1. **The viewport.** The badge in its corner says which graphics path it got (WebGPU, WebGL2 or Canvas 2D) and the
   tier drawn. Cars move down the line in eased steps; each station adds its part while the car dwells there.
2. **The Line panel** on the right drives it: pause, speed, the tier (auto, full, reduced, flat) and Add or Remove
   station. Watch the whole page change with the tier: glass and glows at full, plain at flat.
3. **Paused draws nothing.** Pause the line (the switch, `P`, or Space in the viewport); no frame is drawn until
   something changes, and at full the gradient behind the glass stops drifting, so a still screen is still.
4. **The dock.** Drag a tab to another group, or to a group's edge to split it. Drag the edges between groups
   (or focus one with Tab and use the arrow keys). Close a tab with its ×, and reopen it from the rail or with
   `Alt+Shift+T`. The layout is kept in the browser; *Reset the layout* in the palette puts it back.
5. **The palette.** `Ctrl+K` lists every command with its keys.
6. **The tables.** *Stations* holds 10,000 rows, *Orders* 2,400; scroll, or click in one and use the arrow keys,
   Page Up and Down, Home and End.
7. **Keys:** `Alt+1`…`Alt+5` open the views, `[` and `]` change the speed, `=` and `-` add and remove a station, `T`
   cycles the tier. Hold `.` for slow motion; let go and it runs at speed again.
8. **Tools:** the strip in the top bar, or `V` (select), `H` (pan), `I` (inspect parts). Inspecting brings the
   Stations table forward, opening it if it was closed.
9. **The theme:** *theme* in the Line panel switches to neutral grey, with no glow anywhere, the viewport too.
10. **The slider:** drag *speed* and let go (*speed set* counts each time it is let go); double-click it to reset.

## Licence

Dual-licensed under either of

- the MIT licence ([LICENSE-MIT](LICENSE-MIT)), or
- the Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE)),

at your option.
