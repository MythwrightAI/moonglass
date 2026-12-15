//! Where the window is asked to go, and what becomes of a page of somewhere else.
//!
//! The window is the app's and nothing else's. Left to itself a web view goes wherever a link or a script sends it,
//! and whatever page it lands on is then inside a window that can move, resize and close itself, beside the app's
//! storage. So the page itself is never navigated away from its origin: a page of the web is handed to the system's
//! browser where a person pressed a link to it in the app's own page, and goes nowhere otherwise, as anything else does.
//! A page in a frame may ask to go elsewhere too, and the web view does not say which of them asks.

use crate::asked::origin;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Going {
    /// A page of the app's origin, or something a page of it made for itself: the web view goes there.
    Here,
    /// A page of the web somewhere else: the window stays where it is, and the system's browser opens it if a person
    /// pressed a link to it.
    Outside,
    /// Anything else (a file, a script address, another scheme): nowhere.
    Nowhere,
}

/// Judges an address the window is asked to go to, given the origin of the app it was opened for
/// (`http://127.0.0.1:7794`, as [`origin`] says it).
pub fn going(app: &str, to: &str) -> Going {
    let own = |url: &str| origin(url).is_some_and(|origin| origin == app);
    let to = to.trim();
    // A blank page is the one the window may stand on that is not the app's; a `data:` page or another `about:` page
    // would be a page of no origin in a window that can move, resize and close itself (0.47.1). `about:srcdoc` is a page
    // written into a frame, which the web view asks of here too on Linux and macOS: no window can be sent there.
    if to == "about:blank" || to == "about:srcdoc" {
        return Going::Here;
    }
    if let Some(inner) = to.strip_prefix("blob:") {
        return if own(inner) { Going::Here } else { Going::Nowhere };
    }
    if own(to) {
        Going::Here
    } else if origin(to).is_some() || to.starts_with("mailto:") {
        Going::Outside
    } else {
        Going::Nowhere
    }
}

/// Whether an address may be handed to the system's browser or mail program: `http`, `https` or `mailto` only, and no
/// white space, control character or quote anywhere in it, so the program it reaches can take it for nothing but one
/// address (0.47.1).
pub fn may_go_outside(url: &str) -> bool {
    let plain = !url.is_empty()
        && url.len() <= 2048
        && !url.chars().any(|one| {
            one.is_whitespace()
                || one.is_control()
                || matches!(one, '"' | '\'' | '`' | '<' | '>' | '\\' | '^' | '|')
        });
    let lower = url.to_ascii_lowercase();
    let web = (lower.starts_with("http://") || lower.starts_with("https://")) && origin(url).is_some();
    let mail = lower.strip_prefix("mailto:").is_some_and(|to| to.contains('@') && !to.starts_with('-'));
    plain && (web || mail)
}

/// The program that opens an address outside, and what it is given before the address: the system's own opener, to no
/// shell. On Windows that is the shell's explorer, which opens an address in the browser, never `rundll32`'s
/// `FileProtocolHandler`, which also starts programs named by a path.
pub fn opener() -> (&'static str, &'static [&'static str]) {
    if cfg!(target_os = "macos") {
        ("open", &[])
    } else if cfg!(windows) {
        ("explorer.exe", &[])
    } else {
        ("xdg-open", &[])
    }
}

/// Hands an address to the system's browser (or mail program): one argument, to no shell, and only one
/// [`may_go_outside`] lets go.
pub fn open_outside(url: &str) {
    if !may_go_outside(url) {
        return;
    }
    let (program, args) = opener();
    let _ = std::process::Command::new(program)
        .args(args)
        .arg(url)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn();
}
