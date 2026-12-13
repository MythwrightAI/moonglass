//! Where the window is asked to go, and what becomes of a page of somewhere else.
//!
//! The window is the app's and nothing else's. Left to itself a web view goes wherever a link or a script sends it,
//! and whatever page it lands on is then inside a window that can move, resize and close itself, beside the app's
//! storage. So the page itself is never navigated away from its origin: a page of the web is handed to the system's
//! browser, and anything else goes nowhere.

use crate::asked::origin;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Going {
    /// A page of the app's origin, or something a page of it made for itself: the web view goes there.
    Here,
    /// A page of the web somewhere else: the system's browser opens it, and the window stays where it is.
    Outside,
    /// Anything else (a file, a script address, another scheme): nowhere.
    Nowhere,
}

/// Judges an address the window is asked to go to, given the origin of the app it was opened for
/// (`http://127.0.0.1:7794`, as [`origin`] says it).
pub fn going(app: &str, to: &str) -> Going {
    let own = |url: &str| origin(url).is_some_and(|origin| origin == app);
    let to = to.trim();
    if to.starts_with("about:") || to.starts_with("data:") {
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

/// Hands an address to the system's browser (or mail program): one argument, to no shell, and only an address of
/// the web or a mail address.
pub fn open_outside(url: &str) {
    if !(origin(url).is_some() || url.starts_with("mailto:")) {
        return;
    }
    let (program, args): (&str, &[&str]) = if cfg!(target_os = "macos") {
        ("open", &[])
    } else if cfg!(windows) {
        ("rundll32", &["url.dll,FileProtocolHandler"])
    } else {
        ("xdg-open", &[])
    };
    let _ = std::process::Command::new(program)
        .args(args)
        .arg(url)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn();
}
