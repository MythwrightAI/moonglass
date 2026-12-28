# What is in the repository

Each folder, and the main files of the core. To find a part by what it does, ask
`node scripts/parts.mjs --find "…"` instead.

Panels, chrome and controls are HTML; viewports are canvas surfaces docked among them. Every component declares three
visual tiers: *full* (glass, glows, motion), *reduced* (the same layout, lighter) and *flat* (solid and still). moon
glass picks the tier from the graphics path the canvas got, the headroom left in a frame, and whether the person asked
their system for reduced motion. The look degrades on purpose; the layout never does.

- `src/core/`: the core, plain TypeScript with no framework. Its main files:
  - `registry.ts`: registries by name. An editor's views, widgets, tools, commands, keymaps and contexts are
    registered, never written into its frame.
  - `dock.ts`: the dock, a split tree with tab groups, as plain data and pure functions.
  - `commands.ts`: commands and a layered keymap (built-in, then a package's, then the person's own), presses with
    Shift kept beside Ctrl, Alt or Command (`mod+shift+z`), and held keys (a binding's `up` runs as it is let go,
    or as the window loses the keyboard).
  - `tiers.ts`: the tier chosen from the canvas's signals; the share of full resolution each tier asks of a canvas
    (`detailOf`: 1, 0.5, 0.25, also on the root as `data-detail`); the seven looks by name (`THEMES`: `system`,
    `moon`, `neutral`, `calm`, `grid-iron`, `rose-pine`, `tokyo-midnight`); frame headroom from a frame's own work and
    from the gaps between frames (`FrameCost.frame`, `rest`).
  - `held.ts`: an edge held and dragged, written once a frame and told on release.
  - `windowed.ts`: a table's data through an interface, read a window at a time: each column says what it holds
    (text, a number, a choice from a list, a checkbox, a day) and whether it may be changed; a source that takes
    changes (`change`) and adds rows (`add`, which draws a New row) answers each, yes or no with a sentence.
  - `cells.ts`: editing a table's cells, as Mythwright's tables are edited: a cell chosen with the keys or a click;
    Enter, F2 or typing edits it; Enter saves and goes down, Tab right, Shift+Tab left, Esc leaves it; what is written
    read as its column holds it; the table's keys as commands in the contexts `table` and `table-editing`, in the
    palette and the `?` sheet (`tableKeysSaid` for an app with its own sheet).
  - `immediate.ts`: panels written as one function, run again for each draw (the immediate style),
    `panel("Line", ui => { ui.slider("speed", 0, 10) })`. A slider rounds to its step, resets on a double click (to `reset`, else `init`), and says when it is let go
    (`ui.released("speed")`, or a `released` callback), where an editor makes its undo step.
  - `selection.ts`: one selection (`kind:id`) every view follows, told with who made it; `app.selection`.
  - `tree.ts`: a tree's lines for what is open and a filter, the way to a pick, what each key does.
  - `frames.ts`: one frame scheduler (`app.frames`): frames only when asked (`invalidate`), kept going while
    something says so (`keepGoing`), a burst owed after a renderer is made, then rest.
  - `props.ts`: a property grid bound to a model's get and set, keeping nothing: `propertyGrid('Station', g => {
    g.number('Crew', get, set, { min, max, step, unit }) })`.
  - `charts.ts`: small charts' geometry; `transport.ts`: what a transport drives, and its commands; `simbridge.ts`:
    `bridgeSim`, optional, which has the page around an embedded simulation play its transport by that page's own
    protocol (Mythwright's sim messages), the host's word given by the app as data (decision 0007).
  - `keyboard.ts`: `focusLater`, a focus given in the next frame only where the keyboard has not gone since and
    never out of a modal (decision 0056); `app.openView` gives a view the keyboard so.
  - `surfaces.ts`: `lazySurface`, a surface whose code loads when its view is first shown.
  - `navigate.ts`: zoom, pan and nudge as pure functions (`zoomAbout`, `panBy`, `fitBox`), the `NavTarget` a surface
    offers, and the navigation commands every app is given (decision 0005).
  - `clock.ts`: `SimClock`, fixed simulation steps from real time and speed, capped a frame, panels told ten times a
    second; `easing.ts`: values easing to a target, frames kept coming until they arrive; `path.ts`: a path of
    straights and arcs with `pointAt(s)`.
  - `extensions.ts`: extensions (decision 0006), each one module declaring what it reaches and asks for, adding commands,
    keys, views, settings and file sources through the registries, off until the person turns it on, and taking all
    of it away when turned off. **[docs/extensions.md](extensions.md) is the guide to adding one**, with Google
    Drive (`src/extensions/google-drive/`) worked through.
  - `presence.ts`: a thing appearing and leaving (decision 0009): the phases (gone, entering, shown, leaving),
    whether it moves (the kind at full, a shorter fade at reduced, nothing at flat or with reduced motion) and for how
    long (the `--mg-motion-*` tokens). See [Appearing and leaving](overlays.md#appearing-and-leaving).
  - `settings.ts`: settings, registered by name (`app.settings`, `app.settingValues`); `files.ts`: file sources, the
    places files are opened from and saved to (`app.fileSources`); `localfiles.ts`: the built-in one, this computer.
  - `app.ts`: one editor's registries and dock held together. A tool registered gets a `tool.<id>` command and its
    key; `app.useTool` and `app.tool` choose and read it. `app.enter(context)` and `leave` put the app in a context
    (cropping, inspecting): its keys are heard, and views that name it in `forward` come forward.
- `src/canvas/ladder.ts`: the graphics ladder for an app whose renderers are whole per rung: `climb(make, { webgpu,
  webgl2, canvas2d }, asked)` takes the first of the app's renderers that opens and says why each rung above was
  passed; `askedPath` reads `?gpu=` (or the older `?path=`); `openGpu` opens WebGPU on a canvas; `checked` builds what
  WebGPU may refuse in an error scope, so a refused shader goes on down the ladder instead of leaving a black canvas.
- `src/gpu/`: **the GPU primitives an app builds its own canvas engine from, not an engine** (decision 0008):
  - `acquire(canvas, { prefer, require, force, shaders })`: a device on the best rung (WebGPU, then WebGL2, then the
    2D canvas), with `rung`, `name`, `missed` and `reason` (`WebGL2, since WebGPU: …`), forced by `?gpu=webgl2`;
    `lost` resolves with why, and when the canvas may be acquired again. `colorSpace` asks for sRGB, display-p3 or the
    screen's own.
  - `keepWhole(canvas, byWebGl2)`: for an app that puts its own canvas in the page and draws it with a device had from
    `acquire` or `acquireDevice`. Call it once the device is had, and again after a loss, with whether the rung is
    `webgl2`: without it, a browser drawing WebGL2 without a graphics card may leave a strip of the picture undrawn
    under a solid bar elsewhere on the page. It writes the canvas's `transform`, so an app that transforms its canvas
    itself puts that on a wrapper. `gpuSurface`, the three module's surface and the backdrop call it already.
  - `acquireDevice(ask)`: one device for many canvases, each configured from it and let go as it leaves sight
    (decision 0142).
  - the shared surface, only what every rung does honestly: `texture(source)` (an image, a video frame, a canvas,
    ImageData; `update` for the next frame), `target(w, h)`, `sampler({ filter, wrap })`, `pass(shader, { into,
    inputs, uniforms, sampler })` (a full-screen pass into a target or `'screen'`), `read(target)` (RGBA, top row
    first), `prepare(shader)` (compile now, rejecting with the compiler's words), `cannot` (what the rung cannot do),
    `fence()` and `inFlight()` (a frame's work marked, and the marked frames the GPU has not finished; decision 0051).
    Each rung's own API is in `raw` (WebGPU's adapter, device and context; WebGL2's context; the 2D context), with
    `gpuTexture`, `glTexture` and `canvasOf` to reach a texture's own object.
  - `shader({ name, inputs, uniforms, wgsl, glsl, canvas2d })`: the app's own forms, no translator; `runs` says which
    rungs it can run on. moon glass gives the vertex stage (`uv` (0,0) at the top left on every rung); the WGSL reads
    the uniforms (struct `U`) at binding 0, the sampler at 1, input i at 2 + i; the GLSL the block `U` and `input0`….
  - `gpuSurface({ frames, tier, ask, build })`: a device as a surface in the dock, drawn in the app's frame scheduler
    only when asked, sized at the detail of the tier its rung allows (`tier(rung)`), with a badge (`WebGPU · full`, the reason as its title), rebuilt
    after a loss. The pure parts (`chooseRung`, `climbOrder`, `reasonOf`, `runsOn`, …) are in `rungs.ts`.
- `src/backdrop/`: **a backdrop layer** (decision 0010), one canvas over the whole viewport behind the page's content,
  passed through by the pointer, with a scene drawn on it on the ladder in the app's frames. See
  [A backdrop behind the page](backdrop.md). Its manners are `src/core/backdrop.ts`; its four scenes' models are `bubbles.ts`, `flowers.ts`,
  `snow.ts` and `rain.ts` there, and the bubbles' flow round the page's content is `flow.ts`.
- `examples/effects/`: an effect chain (exposure, a two-pass blur, a vignette) built from `src/gpu` and nothing else,
  each shader in WGSL, GLSL and a 2D form, held on every rung to one table of pixel expectations (`expect.ts`). How an
  app composes its own engine; not part of the kit's API.
- `src/preact/`: the binding, and every part an app draws with; [docs/parts.json](parts.json) lists them all. The
  first of them: the dock in HTML, tab drag, held edges, the command palette, immediate panels, the windowed table (a
  chosen-row callback, a row chosen from outside, following new rows, widened columns, cells edited in place and a New
  row, `celledit.tsx` the editor), keys (held keys too), `ToolStrip`, `TreeView`, `PropertyView`, `Chart` and `Sparkline`, `StatTile`, `Rail`, `TopBar`,
  `Pill`, `SearchButton`, `TransportBar`, `ShortcutsSheet` (on `?`), `Composer` (a field that grows, + to attach at its
  start with an optional menu, inline send at its end; Enter sends, Shift+Enter a new line, Esc lets go; files picked,
  dropped or pasted show as chips, pictures as thumbnails; the app is handed `{ text, files }` and uploads them;
  `look="glass"` draws it as a pane of glass), and the tab strip (`TabStrip`: the tab showing
  joins its panel, icons, close on hover, overflow with a list of all tabs, a ghost and a drop line while dragging,
  a compact density) with `Segmented` for views of one thing. Shots of the tabs in each look are in `docs/shots/`.
- `src/preact/head.tsx`: a page's head (`PageHead`, big or compact, decisions 0069 and 0075), `IconButton`, and the
  rows of a thing's views and tools (`ViewTabs`, `ViewTools`, `FindWords`) that a table's views and a board's head share.
- `src/preact/panel.tsx`: a boxed panel (`Panel`, `PanelLine`) and a status badge (`Badge`), decision 0078; the search
  of everything placed in a page is `SearchInPage` (`src/preact/search.tsx`).
- **[docs/parts.md](parts.md)**: the parts, each with its API. It began with those lifted from ArgoFab (the glass
  composer, the tooltip, dialogs, the slide stage, the layout tokens an app applies while it runs) and is long: look a
  part up by its name.
- [docs/mythwright-inventory.md](mythwright-inventory.md): what Mythwright's client needed from moon glass on
  2026-12-13, before it moved onto it. Kept as it was read then; it is not a list of what is missing today.
- `src/core/drawer.ts` and `src/preact/drawer.tsx`: drawers (decision 0011), a side menu or a sheet registered by name,
  with its command and key; see [A side menu: drawers](overlays.md#a-side-menu-drawers). `src/core/peek.ts` and `src/preact/peek.tsx`: a tab's
  side peek (decision 0058), one thing more at the tab's right with a trail of its own, opened by `peekLink`.
- `src/preact/presence.tsx`: `<Presence>` and `usePresence`, which keep a thing in the page while it leaves; every
  overlay of the kit (the palette, the sheet, the tab list, the composer's menu, a pin's dialogue) appears and leaves
  through it.
- `src/extensions/google-drive/`: the Google Drive extension, a file source over Drive's REST API v3 signed in with
  Google Identity Services' token flow, using the person's own OAuth client id; the example the guide works through.
  The binding draws extensions and files with `ExtensionsView` and `FilesView`.
- `src/nav/`: `navigate(app, element, target)`, the gestures every surface has, and `ZoomArea`, a zoomable DOM area
  (a page, a board) with draggable, nudgeable items.
- `src/check/browser.mjs`: helpers for an app's browser check (launching Chromium here, counting frames asked,
  waiting for a badge, the commands with no keys, screenshots).
- `src/templates/`: **editor templates** (decision 0017), playable editors of a known kind to start a prototype
  from: a video editor, an image editor, a spreadsheet, a content editor and a simulation player, registered in `templates`, each changed by an options object
  rather than code, its layout read and written as JSON (`layout()`, `apply(json)`). `node scripts/template.mjs <id>
  --out file.html` writes one as a single self-contained HTML file that runs in a sandboxed frame. Their pure parts are
  in `src/core/` (`templates.ts`, `timeline.ts`, `formula.ts`, `workbook.ts`, `history.ts`, `imaging.ts`, `content.ts`).
  A simulation plays an app's own model and stage handed in by code (`simstage.ts`; `examples/simulation/`, a wood).
  **[docs/templates.md](templates.md) is the guide.**
- `starter/`: a starter for a new editor: `main.tsx` with the standard dock, keys, commands, palette, sheet, frame loop
  and a navigable canvas; `tsconfig.app.json` and `build.app` to copy beside it.
- `src/three/`: an optional three.js module, three a peer the app supplies: `threeSurface`, a tiered `WebGPURenderer`
  (WebGL2 where WebGPU is not offered) that draws only when asked, with three's own frame loop stopped and its
  bookkeeping done, warm-up frames, picking, labels, a badge and an orbit, pan and fly camera; types in `three.d.ts`.
- `src/styles/`: the tokens and the components' styles (`moonglass.css`, `parts.css` and a sheet for each family of
  parts); the tiers as a mechanism (`tiered.css`) and the looks over it, each dark and light, on `data-theme` and
  `data-light` (`looks/system.css`, what a template and an app made by the command begin in, following the system;
  `looks/glow.css`, the demo's, called `moon`; `looks/neutral.css`, `looks/calm.css`, and Mythwright's client's three in
  `looks/mythwright.css`);
  `tiers.css` is the mechanism with the glow look, as before. Every size of text, row height and padding goes by the
  look's scales (`--mg-size`, `--mg-density`, `--mg-tall`), and the radii by `--mg-round` (decision 0061).
- `demo/`: a vehicle factory, laid out as Mythwright is, with an assembly line in the viewport and views that
  show the parts.
- `examples/simulation/`: an app handing the simulation template its own model and stage.
- `desktop/`: the native window an app runs in. See [desktop/README.md](../desktop/README.md).
- `scripts/`: the commands: `panel.mjs` (an app or a part of one's own, made and looked at), `parts.mjs` (the list of
  parts, searched and written), `template.mjs` (a template as one file), `fill-node-modules.mjs`, and
  `partpictures.mjs` and `shotsheet.mjs` for the pictures.
- `experiments/`: what was measured before something was decided, not part of the kit.
- `test/`: the tests that need no browser (`*.test.ts`), run by node's own test runner, and the browser checks (`*.mjs`).
