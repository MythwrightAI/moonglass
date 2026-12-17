# moonglass-window

A native window any moon glass app runs in (decision 0049). It wraps the system's web view: WebView2 on Windows,
WebKitGTK on Linux and WKWebView on macOS, through `wry` and `tao`. What it shows is the app's own page, so the app is
the same in a browser and in the window.

```sh
moonglass-window --url http://127.0.0.1:7794 --id argofab --title ArgoFab   # an app served already
moonglass-window --dist dist --title "My editor" --icon icon.png            # a built folder, served by the window
```

## What it does

- **Opens an address, or serves a folder.** `--url` opens a page that something else serves. `--dist` serves a built
  app's folder on this machine's loopback, on the same port each time, so the app's storage is kept. Only
  `127.0.0.1` and `localhost` are answered, so a web name pointed at this machine gets nothing. Only a file inside the
  folder is served once every link on the way is followed, and every answer says `nosniff`. A page says what it may
  load (`content-security-policy`): its own origin, and the origins `--reach` names for an extension's service.
- **Takes its title and icon from the app.** `--title` sets the title, or the window follows the page's own `<title>`.
  `--icon` takes a PNG; without one, the window shows moon glass's mark.
- **Opens where it was left.** Size, position, the screen it was on and whether it was maximised are kept per app id.
  The window is made to fit if that screen is gone or smaller.
- **One window per app.** A second opening of the same app brings the open window forward and exits.
- **Keeps the page on its own origin.** A link to the web that a person presses in the app's own page opens in the
  system's browser, and the window stays on the app. A window the page opens as it answers a press gets the same. A page
  in a frame opens nothing outside, and neither does a page that goes elsewhere by itself: no press, no browser. A blank
  page is the only other page the window stands on; a
  `data:` page, file addresses, script addresses and other schemes go nowhere. Only `http`, `https` and `mailto`
  addresses with no white space, control character or quote are handed out, to the system's opener (on Windows the
  shell's explorer, never `rundll32`).
- **A page in a frame calls no other machine.** A frame's policy says where it may fetch from; none that a web view
  knows says whom it may reach by a peer connection. So the window takes that away in every frame, before its scripts
  run, and on Linux turns the web view's own switch off for every page. The app's own page keeps it on Windows and macOS.
- **Says what a browser would.** A page put into full screen says for a few seconds that Esc leaves it. A file the page
  saves goes to the system's Downloads folder on all three systems, beside one of the same name and never over it, and
  the page says so, or that it could not be saved. A link that saves a `data:` address is not followed; give a blob.
- **Puts a file where the person says.** With `--save ask`, or once the page says `askWhereToSave('ask')` as the person
  chose in the app, the system's dialog then asks where each saved file goes, in Downloads with its name. It is moved
  there, and a dialog closed with nothing chosen leaves it in Downloads; the page says which folder it is in. On Linux the
  dialog is GTK's, answered by the desktop's portal where there is one. On Windows it is the system's Save As, run by
  PowerShell, and on macOS AppleScript's, each a program of its own, so the window stays drawn while the person chooses.
  The name reaches each as data, never inside its script. No dialog has yet been opened and answered by a person: what
  chooses, moves and tells is tested, Linux's and Windows' are built and linted, and macOS's is not built.
- **Has no network of its own.** The program asks nothing of anywhere. Only the page makes requests, as it would in
  a browser.
- **Lets the page draw the window's top.** moon glass's `desktopChrome()` (the kit's `TopBar` draws it) claims the
  top. The window then drops the system's title bar and remembers that for next time. A page that stops claiming it
  within four seconds of loading gets the system's bar back, so a window never opens with no bar at all.

Each app has a folder under `%LOCALAPPDATA%\moonglass-window` on Windows, `~/.local/share/moonglass-window` on Linux
and `~/Library/Application Support/moonglass-window` on macOS. `MOONGLASS_WINDOW_HOME` names a different one. The
folder holds `window.json` (the window's place), `app.json` (the port and whether the page draws the top) and
`webview/` (the page's storage and cookies, never another app's; on macOS a store named from the app's id).

## What it says to the page

Before the page's own script runs, the page finds `window.moonglassDesktop`: `frame` (`page`, `overlay` or `system`),
`platform`, `id`, `version`, `safe` (the room the system's buttons take) and `state`. The page asks by
`moonglassDesktop.ask(…)`: `"drag"`, `"minimize"`, `"maximize"` (which also restores), `"close"`, `"state"`,
`{ resize: "se" }` or `{ chrome: true }`. Anything else is ignored. On Linux and macOS a page in a frame can reach the
channel under it, so what `ask` sends carries a word made for each window, and the window hears nothing without it. A
page in a frame has neither the word nor `moonglassDesktop`. A window and a kit from either side of 0.189.0 do not hear
each other, and the system's title bar stands; build them together. The window tells the page what changed
with the event `moonglass-desktop`. `src/core/desktop.ts` reads all of this, and `isDesktop()` says whether it is
there.

## Build and check

The crate has its own `Cargo.toml` and lockfile. Its dependencies are the versions Mythwright's window builds
(`wry` 0.57.2, `tao` 0.37.2), and it builds with `--offline`. On Linux it needs WebKitGTK 4.1 from the system.

```sh
cd desktop
cargo test --offline                 # the parts, with no window (./check runs this, with fmt and clippy)
cargo build --offline --release      # target/release/moonglass-window
./build-windows.sh                   # moonglass-window.exe from Linux, with WebView2Loader.dll, and a zip
```

`build-windows.sh` cross-builds the same way Mythwright's Windows package is built: `cargo zigbuild` for
`x86_64-pc-windows-gnu`. It needs `cargo-zigbuild` (`ZIGBUILD_BIN` names its folder), `zig` and the Rust target. It
writes `target/windows/moonglass-window/` and `target/windows/moonglass-window-<version>-windows-x64.zip`. Keep
`WebView2Loader.dll` next to the program: that is how it finds the WebView2 runtime. Windows 11 has the runtime, and
Windows 10 gets it from Microsoft's Evergreen installer.

`--probe` checks the whole program without a screen. It opens the window unseen and loads the page. It asks the page,
over the window's channel, what it found, then prints that as one line of JSON and closes:

```sh
MOONGLASS_WINDOW_HOME=/tmp/mgw ./target/debug/moonglass-window --dist ../dist/starter --probe
{"chrome":true,"desktop":true,"frame":"page","id":"starter",…,"title":"Starter · moon glass"}
```

The window's chrome is checked in a browser by `test/desktop.mjs`, as the window frames the page. Moving and resizing
a real window still needs a person at a screen.

## Where it has been run

- Linux (WSLg, WebKitGTK 4.1): the tests, and `--probe` on the demo and the starter.
- Linux, 0.2.0, unseen (`--probe`, WebKitGTK 2.52.6): a page in a sandboxed frame reaches the window's channel and asks it
  to close. It closed 0.1.0 and is not heard by 0.2.0. A page written into a frame is shown. A frame finds no peer
  connection, but this system's web view has none to give with its switch on either, so there the switch is untested.
- Windows 11 (WebView2, 2026-12-15): built from Linux. Four windows, one after another, on a page with a sandboxed frame
  and a stand-in relay at another address. With 0.2.0 neither the frame nor a frame in it has a peer connection, and the
  relay heard nothing. With 0.1.0 the same page reached it: 20 UDP packets and 2 TCP connections. A frame that asked the
  window to close, by both ways the web view gives it, was not heard by either: WebView2 does not hand a frame's words on
  to the window. Chromium's `--force-webrtc-ip-handling-policy=disable_non_proxied_udp` is not used: in Chromium 149 it
  stopped UDP, and the relay was still reached over TCP.
- macOS: written from tao's and wry's documentation (a transparent title bar, the system's buttons left in their
  corner, the page told how much room they take). It compiles and passes clippy for `aarch64-apple-darwin` from
  Linux, but has never been linked or run.
