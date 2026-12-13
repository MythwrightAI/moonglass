# 0049: A desktop window every app can run in, whose top the page draws

## Status

accepted

## Date

2026-12-13

## Context

moon glass's apps ran in a browser tab. ArgoFab was offered a browser's app mode as a stand-in for a window, and the
owner declined it (2026-12-13): "I don't want to do Edge mode, I'll just wait for the desktop capabilities, which is
something moonglass should be fitted for too." Mythwright already has a desktop window (`mythwright-app/desktop`, on
`wry` and `tao`). It shows only Mythwright's daemon, though, and its client draws its own bar. The owner tests on
Windows, so a working Windows build comes first.

## Decision

- **One program, `moonglass-window`** (`desktop/`, a Rust crate with its own lockfile). It is a native window around
  the system's web view (WebView2, WebKitGTK, WKWebView) through `wry` 0.57.2 and `tao` 0.37.2, the versions
  Mythwright's window builds. It opens an address (`--url`) or serves a built folder on the loopback (`--dist`), on the
  same port each time so the app's storage is kept. It takes its title and icon from the app.
- **Per app id**: the window's place (Mythwright's `placed`, ported), the web view's storage, and one window. A second
  opening asks the first, on a loopback port named by the id, to come forward, then exits.
- **The page stays on its origin.** A page of the web opens in the system's browser, and anything else goes nowhere.
  The program has no network of its own. The folder server answers only this machine's names for it.
- **The page draws the window's top when it asks to** (`--frame auto`, the default). The window opens with the
  system's title bar. `desktopChrome()` claims the top (`{"window":{"chrome":true}}`), and the window drops its bar
  and remembers that. A page that has not claimed the top four seconds after loading gets the system's bar back.
  `--frame page` and `--frame system` fix the frame either way.
- **The frame's desktop chrome is moon glass's** (`src/core/desktop.ts` pure, `src/desktop/chrome.ts` with no
  framework, `DesktopChrome` in the binding). It provides `isDesktop()`, drag regions (`data-drag-region`, a double
  click maximises), the three buttons, the edges to resize by, and the safe areas (macOS keeps its own buttons). The
  kit's `TopBar` is a drag region and ends with `DesktopChrome`. In a browser none of it draws anything.
- **Windows from Linux** by `desktop/build-windows.sh`, the same way Mythwright's Windows package is built: `cargo
  zigbuild` for `x86_64-pc-windows-gnu`, the exe with `WebView2Loader.dll` beside it, and a zip.

## Reasons

- The owner's word: a real window, on Windows first, and moon glass is to be fitted for it.
- Using the same web view as the browser keeps one app for both: whatever runs in a tab runs in the window, and the
  checks of the page hold for both.
- `wry` and `tao` were already in the cargo cache and proven by Mythwright's window, on Windows too. Nothing new is
  fetched.
- Letting the page claim the top means an app that never draws chrome is still a normal window. One that does draw
  it opens straight into its own look from then on.

## Alternatives considered

- **A browser's app mode (Edge or Chrome `--app`).** The owner declined it. It also gives no control of the frame,
  title, icon or one window per app.
- **Electron or Tauri.** Each brings a runtime or a toolchain that would have to be downloaded. `wry` is the web
  view Tauri itself uses, without the framework.
- **Mythwright's window as it is.** It knows only Mythwright's daemon (signing in, starting it) and depends on
  Mythwright's crates. moon glass knows nothing of Mythwright, so the parts were ported as contracts.
- **A custom URL scheme in place of a loopback port for `--dist`.** It would have no port to collide on. But a custom
  scheme is not a secure context everywhere (WebGPU needs one), and WebKitGTK treats module scripts and workers on it
  differently. `127.0.0.1` is a secure context in every web view.
- **The system's title bar always.** Simpler, but an editor's own bar would then sit under a second one.

## Consequences

- An app runs in the window with `moonglass-window --dist <its build>` or `--url <its server>`. An app on `TopBar`
  gets the chrome with nothing more. One with its own bar calls `desktopChrome({ buttons: endOfItsBar })` and marks
  its empty parts `data-drag-region`.
- The window's buttons take 150 px of the bar. `TopBar` drops its words sooner in the window (below 1,400 px).
- `./check` builds the crate where there is cargo (fmt, clippy, its tests, offline). `test/desktop.mjs` checks the
  chrome in a browser as the window frames it. `--probe` checks the whole program with no window shown.
- Moving and resizing a real window needs a person at a screen. macOS is compiled for but never run.

## Where it lives

- `desktop/` (`src/asked.rs`, `going.rs`, `told.rs`, `served.rs`, `single.rs`, `kept.rs`, `placed.rs`, `icon.rs`,
  `main.rs`; `tests/suite/`; `build-windows.sh`; `README.md`).
- `src/core/desktop.ts`, `src/desktop/`, `src/preact/desktop.tsx`, `TopBar` in `src/preact/shell.tsx`,
  `src/styles/desktop.css`.
- `test/desktop.test.ts`, `test/desktop.mjs` (shot `desktop-chrome`), the `window` gate in `./check`.
