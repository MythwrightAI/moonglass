# moonglass-window

A native window that any moon glass app runs in. It wraps the system's own web view: WebView2 on Windows, WebKitGTK on
Linux and WKWebView on macOS. The app's page is the same one a browser shows.

It is not a browser: links to the web open in the system's browser, and the window stays on the app.

## Status

The crate has a version of its own, in `Cargo.toml`, apart from the kit's.

- **Works today:** on Linux, unseen, with the demo and the starter; and on Windows 11, built from Linux.
- **Not yet:** it has never been run on macOS. No person has yet answered its dialog for where to save a file.

[docs/desktop-window.md](../docs/desktop-window.md) says what was tried on each system.

## What it needs

- Rust 1.95 or later, and on Linux WebKitGTK 4.1 from the system.
- Its crates, already fetched: every command below works offline. `cargo fetch` downloads them.
- An app to show: the built demo in `../dist`, made by `./build` in the folder above.

## Build, check and run

Run these in `desktop/`.

**1. Check it.**

```sh
cargo test --offline
```

Each line of results starts `test result: ok.`

**2. Build it.**

```sh
cargo build --offline --release
```

It ends with a line that starts `Finished`.

**3. Try it unseen.** `--probe` loads the page with no window on the screen, prints what it found and closes.

```sh
MOONGLASS_WINDOW_HOME=/tmp/mgw ./target/release/moonglass-window --dist ../dist/starter --probe
```

It prints one line of JSON with `"desktop":true` in it.

**4. Open it.** This serves the folder on this machine only, for as long as the window is open. Close the window to stop it.

```sh
./target/release/moonglass-window --dist ../dist --title "moon glass"
```

`--help` lists the other options; `--url` opens an app that something else serves.

**Untried for this page:** all four steps, since there was no Rust where it was written. The tests and `--probe` have
run on Linux before, as [docs/desktop-window.md](../docs/desktop-window.md) records.

## Where next

- **What it does, what it says to the page, and the Windows package:** [docs/desktop-window.md](../docs/desktop-window.md).
- **Change the code:** [AGENTS.md](../AGENTS.md).
- **Why it is so:** [decision 0049](../docs/decisions/0049-a-desktop-window-every-app-can-run-in.md).

Its licence is the repository's: [the README above](../README.md#licence).
