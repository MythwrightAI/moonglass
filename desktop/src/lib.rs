//! moon glass's desktop window: a native window any moon glass app runs in.
//!
//! The window is a thin shell around the system's web view (WebView2 on Windows, WebKitGTK on Linux, WKWebView on
//! macOS, through `wry` and `tao`). Everything it shows is the app's own page, served by the app at an address
//! (`--url`) or by the window from a built folder on this machine's loopback (`--dist`, [`served`]). It adds what a
//! browser tab cannot be: a window of the app's own, with its title and icon, opened where it was left
//! ([`placed`]), one for each app ([`single`]), whose top the page may draw itself ([`told`]). It has no network of
//! its own: it asks nothing of anywhere, and the page is kept to its own origin, a page of the web going to the
//! system's browser ([`going`]).
//!
//! Each part is a function of plain values with its tests in `tests/suite`; `main.rs` is the window around them.

pub mod asked;
pub mod going;
pub mod icon;
pub mod kept;
pub mod placed;
pub mod saving;
pub mod served;
pub mod single;
pub mod told;

/// What `--help` says.
pub fn help() -> String {
    format!(
        "moonglass-window {version}: a native window for a moon glass app.\n\n\
         usage: moonglass-window (--url ADDRESS | --dist FOLDER) [--id ID] [--title TITLE] [--icon PNG]\n\
         \x20                       [--frame auto|page|system] [--port PORT] [--reach ORIGIN]... [--save downloads|ask]\n\
         \x20                       [--devtools] [--probe]\n\n\
         --url ADDRESS   open the app served at ADDRESS (http or https), such as http://127.0.0.1:7794.\n\
         --dist FOLDER   serve a built app's FOLDER on this machine's loopback, and open it. The same app is\n\
         \x20               served on the same port each time, so what it keeps in its storage is kept.\n\
         --id ID         the app's id: its window's place, its storage and its one window are kept by it.\n\
         \x20               Made from the title, else the folder or the address, where it is not given.\n\
         --title TITLE   the window's title; else the page's own, as it changes.\n\
         --icon PNG      the window's icon; else moon glass's mark.\n\
         --frame         who draws the window's top: `auto` (the system's until the page draws its own with\n\
         \x20               desktopChrome(), then the page's, remembered), `page`, or `system`.\n\
         --port PORT     the loopback port a --dist folder is served on.\n\
         --reach ORIGIN  an origin a --dist folder's pages may load scripts and frames from and send requests to\n\
         \x20               (an extension's service, such as https://www.googleapis.com); repeat it for more.\n\
         --save          where a file the page saves goes: `downloads` (the system's Downloads folder, the\n\
         \x20               usual) or `ask` (saved there, then the system's dialog asks where it goes). The page\n\
         \x20               may change it as the person chooses, with askWindow({{ save: 'ask' }}).\n\
         --devtools      the web view's developer tools may be opened.\n\
         --probe         open unseen, load the page, ask it one thing over the window's channel, print what\n\
         \x20               was found as one line of JSON and close: a check that needs no screen.\n\
         --version       say the version.\n\n\
         A second opening of an app whose window is open brings that window forward. A page of the web the app\n\
         links to opens in the system's browser; the window stays on the app. The window's place and storage are\n\
         kept under {home}, one folder an app ({var} names another).",
        version = env!("CARGO_PKG_VERSION"),
        home = if cfg!(windows) {
            "%LOCALAPPDATA%\\moonglass-window"
        } else if cfg!(target_os = "macos") {
            "~/Library/Application Support/moonglass-window"
        } else {
            "~/.local/share/moonglass-window"
        },
        var = kept::HOME_VAR,
    )
}

/// The script a probe runs in the page once it has loaded: what it finds, sent back over the window's channel.
pub const PROBE_SCRIPT: &str = "setTimeout(()=>{const d=window.moonglassDesktop;d?.ask({probe:{\
title:document.title,origin:location.origin,desktop:!!d,frame:d?d.frame:null,platform:d?d.platform:null,id:d?d.id:null,\
chrome:!!document.querySelector('[data-desktop-chrome]')}});},600);";

/// What a probe's page found, where that is what it said ([`told::said`]).
pub fn probe_of(said: &serde_json::Value) -> Option<String> {
    let found = said.get("window")?.get("probe")?;
    found.is_object().then(|| found.to_string())
}
