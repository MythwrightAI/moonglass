# Building, serving and checking, in full

moon glass's tools are its own (moonglass-180): **esbuild, TypeScript, three (for `src/three` and the demo's 3D view),
preact, node's type declarations and playwright-core are declared in `package.json`, each at one version, and locked in
`package-lock.json`**, read from `./node_modules`. Fill it with `npm ci` where downloading is allowed, or with
`node scripts/fill-node-modules.mjs <folder>`, which copies each locked package from another `node_modules` that holds it
at the same version and downloads nothing. It fills the repository it lives in, wherever it is run from, refuses that
repository's own folder, and changes nothing until every package is copied whole. Set `MOONGLASS_NODE_MODULES` to read from another `node_modules` instead.
The lockfile names the platform packages of esbuild and TypeScript for Linux on x64 alone. On another system they are
not locked, and `npm ci` has not been tried there.

It needs node (24 is what it is worked on with, and it must run TypeScript as it is), Python 3's standard library, for
`./check` and `./serve`, and git. The desktop window needs Rust as well.

```sh
./build          # bundles the demo, the starter, the templates and the simulation example into dist/
./serve          # builds, then serves dist/ on http://127.0.0.1:7791 in the background (--port 7793 or MOONGLASS_PORT names another port)
./serve --stop   # stops it (its process id is kept in .serve.pid)
./check          # the gate: the ledger, sizes, the budget, the version, the types (here and as an app outside sees
                 # them), the list of parts, the tests, and the desktop window's crate where there is a cargo
./check --fast   # the first four, which build nothing
```

Several lanes work at once, each with a port of its own: `./serve --port 7793` (or `MOONGLASS_PORT=7793 ./serve`), then
`node test/frames.mjs http://127.0.0.1:7793` (or `MOONGLASS_PORT=7793 node test/frames.mjs`). A port that is taken is said,
and nothing is served.

Each build leaves a mark beside the page, `dist/built.json`: the version, an id new every time and when it was built.
Before a check opens the page it compares the mark served with its own folder's, and stops where the page was built by
another folder or an earlier build, or where a file under `src`, `demo`, `starter`, `examples` or `build` is newer than
it (not held under `./build --watch`). `--any-page` lets it go on and says which version it is looking at, to compare
with an older build on purpose (`test/ownpage.mjs`; an app's own check, which imports `src/check/browser.mjs`, is not
stopped).

The browser checks, `test/*.mjs`, drive the built demo in a headless Chromium, so they are not part of `./check`.
[AGENTS.md](../AGENTS.md) says what each of them holds. The first is a short frame check: a paused line asks for no
frame, each tier is drawn when chosen, the table keeps at most 200 rows in the page, keys typed straight after Ctrl+K
reach the palette, and the three.js view rests while the line is paused. `BROWSER` names a Chromium binary (the newest
headless shell in Playwright's cache is used otherwise), and `BROWSER_LIBS` directories of shared libraries it needs.
`panel.mjs look` needs the same browser, and stops with "No browser found" where there is none.

```sh
./serve && node test/frames.mjs
# and some of the others:
node test/cells.mjs        # the Parts table edited by the keys: each kind of cell, a no with its sentence, the New row
node test/extensions.mjs   # Google Drive turned on, connected, a file opened and saved, against a stand-in of Drive
node test/effects.mjs      # the GPU primitives on WebGPU, WebGL2 and the 2D canvas: rung, reason, the pixel table
node test/presence.mjs     # appearing and leaving: each kind, each way of dismissing, reduced, flat and reduced motion
node test/backdrop.mjs     # the bubbles on every rung, the tiers, reduced motion, hidden and left, and what they cost
node test/flowers.mjs      # the flowers on every rung, the content kept clear, the tiers and the picker
node test/inspect.mjs      # a click on a bubble or petal: the targeting display, its readout, RUPTURE, never over content
node test/tiers.mjs        # the tier key, in six copies at once: no flash of full on auto, and `t` holds
node test/drawer.mjs       # the menus: key and pointer, the keyboard in and back, Tab kept in, the scrim, calm, flat
```

`test/effects.mjs` offers WebGPU to the headless shell with the flags in `src/check/browser.mjs` (`WEBGPU_FLAGS`:
SwiftShader's Vulkan, which the shell carries); `MOONGLASS_NO_WEBGPU=1` leaves that rung out where a browser cannot
offer it.

Open <http://127.0.0.1:7791>. From Windows with this checkout in WSL, open the same address in a Windows browser:
WSL forwards localhost. Add `?gpu=webgl2` or `?gpu=canvas2d` to the address to start every viewport lower on the
graphics ladder (`?path=` still works).

Open <http://127.0.0.1:7791/starter/> for the starter, <http://127.0.0.1:7791/templates/> for the editor templates and
<http://127.0.0.1:7791/examples/simulation/> for an app's own simulation.
