# moon glass

*A working name, not the public one.*

moon glass is a kit for building editors that run in a browser: docked panels, commands with keys, tables, dialogs and
canvas viewports. It is written in TypeScript and drawn with Preact. Where the graphics are weak, or the person asks for
less motion, its look steps down from glass to flat. The layout stays the same.

It is not an editor itself, and not a graphics engine. It holds no accounts, keys or permissions: those are the app's.

## Status

In use and still changing, below version 1.0. [CHANGELOG.md](CHANGELOG.md) says what each version changed. This page was
checked on 2026-12-17 against commit `b401702`, version 0.249.0.

Works today:

- **In a browser:** the parts in [docs/parts.json](docs/parts.json), five editor templates, and a demo that shows them.
  The browser checks run in Chromium only.
- **In a desktop window:** on Linux and Windows 11. [desktop/README.md](desktop/README.md) says what was tried.

Not yet:

- `FrameCanvas`, the endless board of frames, draws its layers with WebGPU or the 2D canvas, and not yet with WebGL2.
- There is no rich text editor. The kit draws the menus and handles round one that the app brings.
- There is no terminal. `LogView` shows lines as they come, and nothing can be typed back.
- The desktop window has never been run on macOS.
- It is not published as a package. An app imports it by path, from a checkout beside its own.

## What it needs

- Linux on x64, or Windows through WSL. The lockfile names no other system's packages, so others are untried.
- Node 24, Python 3 and git, and a browser to see the demo in.
- Rust, only for the desktop window.

It needs no other project to build. ArgoFab, which makes editors, and Mythwright's web client are built on it.

## Build, check and run

Run these in the repository's folder.

**1. Fetch the tools.** This downloads packages from npm into `node_modules`.

```sh
npm ci
```

It ends by saying how many packages were added.

**2. Check it.** If `cargo` is installed, this also checks the desktop window, offline. That needs a default Rust
toolchain and the window's crates already fetched; without them the `window` line fails and the others still count.

```sh
./check
```

The last line shows it worked: `check passed in 161 s: ledger, sizes, budget, version, types, outside, parts, tests, notes, options, old app, window`.

**3. Run the demo.** This builds it, then leaves a server running in the background on port 7791, for this machine only.

```sh
./serve
```

Its last line starts `serving on http://127.0.0.1:7791`. Open that address: cars move down an assembly line, and `?` lists the keys.

**4. Stop the server.**

```sh
./serve --stop
```

It prints `stopped`.

**Untried for this page:** steps 1, 3 and 4, and the `window` line of step 2. They could not be run where it was written;
what they print is read from the scripts. Every other line of `./check` passed there.

## Where next

- **Make an app:** [docs/first-app.md](docs/first-app.md), one page and one command.
- **Read the guides:** [docs/README.md](docs/README.md) lists every page, the demo's tour among them.
- **Change the code:** [AGENTS.md](AGENTS.md) has the rules and the checks.
- **See why it is so:** [docs/decisions/README.md](docs/decisions/README.md) indexes the decisions.

## Licence

Dual-licensed under either of

- the MIT licence ([LICENSE-MIT](LICENSE-MIT)), or
- the Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE)),

at your option.
