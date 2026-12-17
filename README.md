# moon glass

*A working name, not the public one.*

moon glass is a design system for editors, and the engine of their graceful degradation. Its panels, chrome and
controls are HTML; its viewports are canvas surfaces docked among them. Every component declares three visual
tiers, *full* (glass, glows, motion), *reduced* (the same layout, lighter) and *flat* (solid and still), and moon
glass picks the tier from what the canvas reports: the graphics path it got, the headroom left in a frame, and
whether the person asked their system for reduced motion. The look degrades on purpose; the layout never does.

It is made for ArgoFab, which makes editors, and is kept apart so that others (Mythwright, a film studio)
may use it. See [docs/decisions/](docs/decisions/README.md) for why it is shaped the way it is.

**Making an app on it? [docs/first-app.md](docs/first-app.md) is one page, and all that is needed to begin:**
`node scripts/panel.mjs new <name> --app` makes a small whole app to change into yours.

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
  - `windowed.ts`: a table's data through an interface, read a window at a time: each column says what it holds
    (text, a number, a choice from a list, a checkbox, a day) and whether it may be changed; a source that takes
    changes (`change`) and adds rows (`add`, which draws a New row) answers each, yes or no with a sentence.
  - `cells.ts`: editing a table's cells, as Mythwright's tables are edited: a cell chosen with the keys or a click;
    Enter, F2 or typing edits it; Enter saves and goes down, Tab right, Shift+Tab left, Esc leaves it; what is written
    read as its column holds it; the table's keys as commands in the contexts `table` and `table-editing`, in the
    palette and the `?` sheet (`tableKeysSaid` for an app with its own sheet).
  - `immediate.ts`: panels written the way Dear ImGui's are, `panel("Line", ui => { ui.slider("speed", 0, 10) })`.
    A slider rounds to its step, resets on a double click (to `reset`, else `init`), and says when it is let go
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
    of it away when turned off. **[docs/extensions.md](docs/extensions.md) is the guide to adding one**, with Google
    Drive (`src/extensions/google-drive/`) worked through.
  - `presence.ts`: a thing appearing and leaving (decision 0009): the phases (gone, entering, shown, leaving),
    whether it moves (the kind at full, a shorter fade at reduced, nothing at flat or with reduced motion) and for how
    long (the `--mg-motion-*` tokens). See *Appearing and leaving* below.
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
    `lost` resolves with why, and when the canvas may be acquired again.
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
  passed through by the pointer, with a scene drawn on it on the ladder in the app's frames. See *A backdrop behind
  the page* below. Its manners are `src/core/backdrop.ts`; the first scene's model, the bubbles, `src/core/bubbles.ts`,
  and their flow round the page's content, `src/core/flow.ts`.
- `examples/effects/`: an effect chain (exposure, a two-pass blur, a vignette) built from `src/gpu` and nothing else,
  each shader in WGSL, GLSL and a 2D form, held on every rung to one table of pixel expectations (`expect.ts`). How an
  app composes its own engine; not part of the kit's API.
- `src/preact/`: the first binding: the dock in HTML, tab drag, held edges, the command palette, immediate panels,
  the windowed table (a chosen-row callback, a row chosen from outside, following new rows, widened columns, cells
  edited in place and a New row, `celledit.tsx` the editor), keys
  (held keys too), `ToolStrip`, `TreeView`, `PropertyView`, `Chart` and `Sparkline`, `StatTile`, `Rail`, `TopBar`,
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
- **[docs/mythwright-inventory.md](docs/mythwright-inventory.md)**: what Mythwright's client needs from moon glass, what
  it has, what is missing and in what order.
- **[docs/parts.md](docs/parts.md)**: the parts lifted from ArgoFab, each with its API: the glass composer, the
  tooltip, the gliding `Segmented`, dialogs (`app.dialogs`), the slide stage, the layout tokens an app applies while
  it runs (`app.tokens`: numbers, and words: a line, a list of lines, a choice), an outline an app keeps, and inbox lines.
- `src/core/drawer.ts` and `src/preact/drawer.tsx`: drawers (decision 0011), a side menu or a sheet registered by name,
  with its command and key; see *A side menu: drawers* below. `src/core/peek.ts` and `src/preact/peek.tsx`: a tab's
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
  **[docs/templates.md](docs/templates.md) is the guide.**
- `starter/`: a starter for a new editor: `main.tsx` with the standard dock, keys, commands, palette, sheet, frame loop
  and a navigable canvas; `tsconfig.app.json` and `build.app` to copy beside it.
- `src/three/`: an optional three.js module, three a peer the app supplies: `threeSurface`, a tiered `WebGPURenderer`
  (WebGL2 where WebGPU is not offered) that draws only when asked, with three's own frame loop stopped and its
  bookkeeping done, warm-up frames, picking, labels, a badge and an orbit, pan and fly camera; types in `three.d.ts`.
- `src/styles/`: the tokens and the components' styles (`moonglass.css`, `parts.css`); the tiers as a mechanism
  (`tiered.css`) and the looks over it (`looks/glow.css`, the default; `looks/neutral.css`, `looks/calm.css` and
  Mythwright's client's three, each dark and light, in `looks/mythwright.css`, on `data-theme` and `data-light`);
  `tiers.css` is the mechanism with the glow look, as before. Every size of text, row height and padding goes by the
  look's scales (`--mg-size`, `--mg-density`, `--mg-tall`), and the radii by `--mg-round` (decision 0061).
- `demo/`: a vehicle factory, laid out as Mythwright is, with an assembly line in the viewport.
- `test/`: the core's tests, run by node's own test runner.

## Appearing and leaving

A modal, a drawer, a menu or a popover appears and leaves with one line: wrap the element in `<Presence>` and give it
whether it is shown. It stays in the page until it has left, however it was dismissed.

```tsx
import { Presence } from '../moonglass/src/preact/index.ts'; // where moon glass sits beside the app

<Presence show={open} kind="drawer" edge="right"><aside class="drawer">…</aside></Presence>
```

- `kind`: `pop` (the default: a small rise and grow, for a menu or a popover), `fade`, `scale` (a dialog), or
  `slide-left`, `slide-right`, `slide-up`, `slide-down`, the way it moves as it comes (a toast from below is
  `slide-up`), and `drawer`, all of it from its `edge` and back, at the reduced tier too (decision 0175).
- `origin`: where it grows from, as CSS's `transform-origin` (`top right` for a popover under a button at the right);
  `distance`: how far a slide goes (all of its width or height unless given); `duration`: milliseconds, over the
  tokens; `appear={false}`: no entrance when first drawn already shown; `onGone`: told once it has left.
- A modal is two that share `show`: the scrim fades and the dialog in it pops or scales.

  ```tsx
  <Presence show={open} kind="fade">
    <div class="mg-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()} onMouseDown={keepFocus}>
      <Presence show={open} kind="scale"><div role="dialog">…</div></Presence>
    </div>
  </Presence>
  ```

- `usePresence(show, options)` gives `{ rendered, phase, class, style, inert }` for an element of one's own, with
  `presenceProps(shown, 'my-menu')` to put them on it.

The tier and the motion decide whether it moves, never the component: at *full* the kind plays, at *reduced* every
kind is a shorter fade, at *flat* or with reduced motion asked of the system it appears and leaves at once. The lengths
and easing are tokens (`--mg-motion-enter`, `--mg-motion-leave`, `--mg-motion-ease-enter`, `--mg-motion-ease-leave`).
Focus stays the component's to move (in as it appears, back as it is dismissed); a leaving element is inert. Draw an
overlay at the app's root: inside a panel, the panel's glass holds anything `position: fixed` to the panel.

## A side menu: drawers

A drawer comes in over the page from an edge, slides by presence (instant with reduced motion or at flat), and gives
the keyboard back to what opened it. Register it, and it has a command and a key:

```tsx
import { AppDrawer, drawerToggle } from '../moonglass/src/preact/index.ts';

app.drawers.add({ id: 'menu', title: 'Menu', key: 'alt+m', narrowSide: 'bottom' });

<button class="hamburger" aria-label="Menu" {...drawerToggle(app.drawers, 'menu')}>…</button>
<AppDrawer drawers={app.drawers} id="menu" header={<h2>My app</h2>} footer={<Settings />}>
  <button class="mg-drawer-item" onClick={() => (app.drawers.hide('menu'), newThing())}>New <kbd>Alt+N</kbd></button>
</AppDrawer>
```

- `app.drawers.add({ id, title, side, narrowSide, size, key, modal, scrimCloses })`: `side` is `left` (the default),
  `right` or `bottom`; `narrowSide` the side below 600 pixels wide; `size` its width (its height at the bottom);
  `modal: false` for one beside a page still in use; `scrimCloses: false` for one that must be answered.
  `app.drawers.show(id)`, `hide(id)`, `toggle(id)`, `isOpen(id)`, `listen(heard)`; the command `drawer.<id>`.
- `<AppDrawer drawers id header footer closer returnFocus>` draws a registered one; `<Drawer open onClose label side
  narrowSide size modal scrimCloses header footer closer returnFocus id>` one whose state the app keeps (`onClose` is
  told why: `escape`, `scrim`, `toggle`). `closer={false}` leaves out its close button; `returnFocus` names where the
  keyboard goes back to, where it should not be what had it as it opened. `data-autofocus` on an element inside
  takes the keyboard first as it opens; otherwise the body's first button does.
- `.mg-drawer-item` is a menu's row (its keys in a `kbd` at the end). Draw a drawer at the app's root.

## A backdrop behind the page

A scene drawn behind everything, on its own canvas over the whole viewport, that the pointer passes through. Bubbles
is the first scene: realistic soap bubbles that pop up, swirl in and out of the frame, and now and then pop.

```tsx
import { Backdrop } from '../moonglass/src/preact/index.ts';
import { bubbles } from '../moonglass/src/backdrop/index.ts';

<Backdrop scene={bubbles({ density: 1, speed: 1, hue: 0 })} frames={app.frames} />
```

```ts
import { bubbles, mountBackdrop } from '../moonglass/src/backdrop/index.ts';

const layer = mountBackdrop({ scene: bubbles({ density: 0.8 }) });
layer.scene(bubbles({ density: 1.2 })); // new options, the bubbles there kept
layer.dispose();
```

- `bubbles({ … })`: `density` (a share of the number the viewport's area is given, 1), `speed` (1), `hue` (degrees the
  film's colours are turned, 0), `pops` (how likely a bubble pops at the end of its life rather than fading, 0.5),
  `ground` (the colour it floats over; the page's background where none is given), `keepClear` (a function giving the
  page's content as places `{ x, y, width, height, radius }` in CSS pixels, which the bubbles flow round and never
  cross: decision 0012), `clearMargin` (how far outside a place a disc keeps, 18), `clearAlpha` (a fade near the
  places as well, 1: none), `passEvery` (the mean seconds between passers, bubbles that drift behind the content now and
  then: 75; 0 for never; decision 0013), `passAlpha` (how much of a passer shows over the content, 0.5), `seed`.
- The content's places, from the page: `rectsOf(elements, pad)` gives each element's box with its rounded corners, and
  `watchClear(layer, elements)` tells the layer whenever one changes size (and `refresh()` after a new slide), so the
  scene reads them at once instead of at its read about once a second; `layer.clearChanged()` says so by hand. A change
  of places is morphed to, never jumped to (decision 0019); while content animates (a slide's crossfade),
  `layer.holdClear(ms)` or `watchClear(layer, elements, { settle: ms })` reads them once it has come to rest.

  ```ts
  const content = () => document.querySelectorAll('.steps, .question, .choices, .visual, .field');
  const layer = mountBackdrop({ scene: bubbles({ keepClear: () => rectsOf(content()) }) });
  const watch = watchClear(layer, content);
  ```
- `mountBackdrop({ scene, frames, tier, calm, fps, restAfterBlur, ask, into, report })`: `frames` the app's frame
  scheduler (one of its own where none is given); `tier` and `calm` functions where the app keeps its own (the root's
  `data-tier` and `data-motion`, and the system's reduced motion, where not); `fps` a lower cap than 30;
  `restAfterBlur` milliseconds without the keyboard before it rests (15,000). The handle's `stats()` says the rung,
  the tier, whether it runs or why not, the frame rate and the time a frame takes.
- It follows the page's tier: full is everything at 30 frames a second, reduced fewer and slower bubbles with none
  popping at 24, flat nothing at all; reduced motion makes the bubbles near still at 4,
  and takes away what falls (flowers, snow, rain), whose ground is then drawn once and no more. It draws nothing while the tab is hidden
  or the window has been left for a while; a press, a key or a scroll on the page wakes it as `focus` does, so a window
  that tells no focus never leaves it resting. A device that cannot build the scene, or is lost at once, is let go and
  the rung below taken on a canvas of its own (decision 0045). It gives the GPU no frame while two of its own are
  still on it, so a slow or busy GPU is never left a backlog that the page's own frames wait behind, and a device it
  lets go is disposed once its frames are done (decision 0051); `stats()` says `inFlight` and how many frames it
  `waited`. The page's own background belongs on the root (`html`):
  an opaque one on `body` hides the layer.
- **Flowers**, the second scene: `flowers({ palette, density, speed, wind, blossoms, keepClear, clearMargin, seed,
  ground })`, petals curved in three dimensions fluttering down round the content (decision 0176), a few at a time; `palette` is
  `cherry` (the default), `autumn` (beech, maple and ginkgo leaves) or `wildflower` (petals of five kinds), `wind` a
  steady push across (0.04 of the shorter side a second; negative to the left), `blossoms` the share that are whole
  blossoms (0.04; autumn has none). `<Backdrop scene={flowers({ palette: 'autumn' })} />` swaps scenes in place.
- **Inspecting** (decisions 0016, 0018): click (or tap) a bubble or a petal and a targeting display reads out the
  model's own figures, a bubble's structural integrity among them, until a click on empty space, Esc, or the thing
  pops or leaves; hovering one only shows a pointer. The label keeps off the page's content and the window's edges, its
  thin grey leader (`--mg-hud-leader`) crossing no content. Nothing over the content or a control, at full only.
  `inspect: 'click'` (the default), `'hover'` or false on `mountBackdrop` (or `<Backdrop inspect={…}>`);
  `layer.inspected()` says what it shows.
- Open <http://127.0.0.1:7791/bubbles/> or <http://127.0.0.1:7791/flowers/> for the demo (`?density=`, `?speed=`,
  `?hue=`, `?palette=`, `?wind=`, `?tier=`, `?fps=`, `?gpu=`).

## Build, serve and try it

moon glass's tools are its own (moonglass-180): **esbuild, TypeScript, three (for `src/three` and the demo's 3D view),
preact, node's type declarations and playwright-core are declared in `package.json`, each at one version, and locked in
`package-lock.json`**, read from `./node_modules`. Fill it with `npm ci` where downloading is allowed, or with
`node scripts/fill-node-modules.mjs <folder>`, which copies each locked package from another `node_modules` that holds it
at the same version and downloads nothing. Set `MOONGLASS_NODE_MODULES` to read from another `node_modules` instead.
The lockfile holds the platform packages of this machine (Linux on x64) for esbuild and TypeScript; `npm ci` elsewhere
fetches its own.

```sh
./build          # bundles the demo into dist/
./serve          # builds, then serves dist/ on http://127.0.0.1:7791 in the background
./serve --stop   # stops it (its process id is kept in .serve.pid)
./check          # the gate: the ledger, sizes, the budget, the type check and the tests
```

A short frame check drives the built demo in a headless Chromium (it needs a browser, so it is not part of
`./check`): a paused line asks for no frame, each tier is drawn when chosen, the table keeps at most 200 rows in the
page, keys typed straight after Ctrl+K reach the palette, and the three.js view rests while the line is paused. `BROWSER` names a Chromium binary (the newest Playwright headless shell is used otherwise), and `BROWSER_LIBS`
directories of shared libraries it needs.

```sh
./serve && node test/frames.mjs
node test/cells.mjs        # the Parts table edited by the keys: each kind of cell, a no with its sentence, the New row
node test/extensions.mjs   # Google Drive turned on, connected, a file opened and saved, against a stand-in of Drive
node test/effects.mjs      # the GPU primitives on WebGPU, WebGL2 and the 2D canvas: rung, reason, the pixel table
node test/presence.mjs     # appearing and leaving: each kind, each way of dismissing, reduced, flat and reduced motion
node test/backdrop.mjs     # the bubbles on every rung, the tiers, reduced motion, hidden and left, and what they cost
node test/flowers.mjs      # the flowers on every rung, the content kept clear, the tiers and the picker
node test/inspect.mjs      # hovering a bubble or petal: the targeting display, its readout, RUPTURE, never over content
node test/tiers.mjs        # the tier key, in six copies at once: no flash of full on auto, and `t` holds
node test/drawer.mjs       # the menus: key and pointer, the keyboard in and back, Tab kept in, the scrim, calm, flat
```

`test/effects.mjs` offers WebGPU to the headless shell with the flags in `src/check/browser.mjs` (`WEBGPU_FLAGS`:
SwiftShader's Vulkan, which the shell carries); `MOONGLASS_NO_WEBGPU=1` leaves that rung out where a browser cannot
offer it.

Open <http://127.0.0.1:7791>. From Windows with this checkout in WSL, open the same address in a Windows browser:
WSL forwards localhost. Add `?gpu=webgl2` or `?gpu=canvas2d` to the address to start every viewport lower on the
graphics ladder (`?path=` still works).

Open <http://127.0.0.1:7791/starter/> for the starter.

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
5. **The palette and the sheet.** `Ctrl+K` lists every command with its keys; `?` shows every shortcut, grouped.
6. **The tables.** *Stations* holds 10,000 rows, *Orders* 2,400; scroll, or click in one and use the arrow keys,
   Page Up and Down, Home and End. *Parts* (`Alt+P`) edits: choose a cell, press Enter or type, Enter saves and goes
   down, Tab right, Esc leaves it; Space ticks *Checked*; *New part* at the end adds a row. Leave a part without a
   name, or give it the name of another, and the demo's data says no, with a sentence.
7. **Keys:** `Alt+1`…`Alt+0` open the views, `[` and `]` change the speed, `.` and `,` step, `Alt+=` and `Alt+-` add
   and remove a station, `T` cycles the tier, `L` the look. Hold `S` for slow motion; let go and it runs at speed.
8. **Tools:** the strip in the top bar, or `V` (select), `H` (pan), `I` (inspect). Inspecting brings the Inspector
   forward, opening it if it was closed.
9. **The look:** *theme* in the Line panel: moon (glass and glow at full), neutral (grey, no glow) or calm (slate, a
   soft depth), or Mythwright's grid iron, rosé pine and tokyo midnight; the viewports follow. Help and settings (F1)
   says light or dark and the look's size, density, corners and letters.
10. **The slider:** drag *speed* and let go (*speed set* counts each time it is let go); double-click it to reset.
11. **One selection:** pick a station or a car in the tree, in either viewport (click it), in the *Stations* table
    or the *Cars built* log; every other view follows, and the *Inspector* edits it (drag a number's label, or type,
    or use the arrow keys). Crew shows as dots on the gantry; *Lamp* turns its light off.
12. **The transport** in the bar: play and pause (`P`), step (`.` and `,`), speeds (`[`, `]`), and the timeline: drag
    it back and the line plays on from there. Opened in a frame with `?sim=<word>`, the line is also played by the page around it, by that
    page's messages in its word (`src/core/simbridge.ts`, decision 0007).
13. **3D:** the *Body line 3D* tab loads three.js only when first opened; drag to orbit, right-drag to pan, the wheel
    to zoom, click a car or a gantry to select it. Paused, it asks for no frames.
14. **Charts:** *Throughput* draws cars built, the frame's cost against 60 Hz, and crew by station, live.
15. **The dock:** *Open Throughput beside the viewport* in the palette splits it in; close a tab and the one shown
    before it comes back; `Alt+PgUp`/`Alt+PgDn` turn tabs (Ctrl+Tab, Ctrl+W and Ctrl+PgUp/PgDn in a desktop window,
    where the browser does not keep them). *tabs* in the Line panel switches to the compact density. Widen a table's
    column by dragging its header's right edge.
16. **Zoom, pan and drag, the same everywhere:** in the 2D line, the 3D view or the *Floor plan*: Ctrl+wheel or a
    pinch zooms, `Ctrl+=`/`Ctrl+-` too, `0` fits, `F` frames the selection, Space and a drag or a middle drag pans,
    the arrows pan. On the floor plan, drag a station card; Esc while dragging puts it back; select one and the arrows
    nudge it (Shift for ten).

17. **Effects** (`Alt+E`; its panel *Effect chain*, `Alt+Shift+E`): a test card through exposure, a blur and a
    vignette, built from `src/gpu`'s primitives. The badge says the rung and the tier, its title why that rung; drag
    the sliders and it draws once; at *flat* the blur is left out, at *reduced* it runs at half size.

18. **Files and extensions:** *Files* (`Alt+F`) opens a file from this computer (`Ctrl+O`) into a box; `Ctrl+S` saves it
    back. *Extensions* (`Alt+X`) offers Google Drive: give it your own OAuth client id (see
    [docs/extensions.md](docs/extensions.md)), turn it on, and Drive appears in *Files*, with Connect.

19. **Motion** (`Alt+M`): each kind of presence toggled by its button, and a dialog and a drawer dismissed by Esc, a
    click outside or Close, each leaving before it goes. Change the tier: at reduced every kind fades, at flat nothing
    moves.

## A desktop window

`moonglass-window` (in `desktop/`, decision 0049) runs any moon glass app in a native window: WebView2 on Windows,
WebKitGTK on Linux and WKWebView on macOS. It serves a built folder (`--dist dist`) or opens an address
(`--url http://127.0.0.1:7794`). It reopens where it was left, keeps one window per app, and sends links to the web to
the system's browser. In it the kit's `TopBar` becomes the title bar: its empty parts move the window and it ends
with the window's three buttons (`desktopChrome()`, `isDesktop()`); in a browser it is the same bar and nothing more.
`desktop/build-windows.sh` builds `moonglass-window.exe` from Linux. [desktop/README.md](desktop/README.md) says how.

## Licence

Dual-licensed under either of

- the MIT licence ([LICENSE-MIT](LICENSE-MIT)), or
- the Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE)),

at your option.
