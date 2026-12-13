//! What the window and the page say to each other.
//!
//! The page is told how it is framed before any of its own script runs ([`page_setup`]): it finds
//! `window.moonglassDesktop`, which moon glass's `isDesktop()` reads. It asks the window to do what a title bar does
//! through wry's channel (`window.ipc.postMessage`), as a small JSON message ([`Ask::from_message`]), and it is told
//! what changed of the window by an event, `moonglass-desktop` ([`state_script`]).

use serde_json::{Value, json};

/// An edge or corner of the window, to resize it by.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Edge {
    North,
    South,
    East,
    West,
    NorthEast,
    NorthWest,
    SouthEast,
    SouthWest,
}

/// Who draws the top of the window.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Framing {
    /// The page: its own bar, its own buttons, its own edges (Windows and Linux).
    Page,
    /// The page draws the bar under the system's buttons in its corner, as a macOS window with no title bar is made.
    Overlay,
    /// The system, title bar and all.
    System,
}

impl Framing {
    /// The page's framing on this system, where the page draws the top.
    pub fn drawn_by_page() -> Framing {
        if cfg!(target_os = "macos") { Framing::Overlay } else { Framing::Page }
    }

    pub fn name(self) -> &'static str {
        match self {
            Framing::Page => "page",
            Framing::Overlay => "overlay",
            Framing::System => "system",
        }
    }
}

/// What the page asks of the window.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ask {
    /// Follow the pointer until the button is let go.
    Drag,
    Resize(Edge),
    Minimize,
    /// Or back to its size, where it is maximised already.
    Maximize,
    Close,
    /// The page draws the top of the window from now on (`true`), or no longer (`false`).
    Chrome(bool),
    /// Tell the page how the window is now, as the event it hears.
    State,
}

impl Ask {
    /// Reads what the page sent. It comes from a web page, so anything that is not exactly one of these is ignored.
    pub fn from_message(message: &str) -> Option<Ask> {
        let value: Value = serde_json::from_str(message).ok()?;
        let asked = value.get("window")?;
        if let Some(edge) = asked.get("resize") {
            return Some(Ask::Resize(match edge.as_str()? {
                "n" => Edge::North,
                "s" => Edge::South,
                "e" => Edge::East,
                "w" => Edge::West,
                "ne" => Edge::NorthEast,
                "nw" => Edge::NorthWest,
                "se" => Edge::SouthEast,
                "sw" => Edge::SouthWest,
                _ => return None,
            }));
        }
        if let Some(chrome) = asked.get("chrome") {
            return chrome.as_bool().map(Ask::Chrome);
        }
        match asked.as_str()? {
            "drag" => Some(Ask::Drag),
            "minimize" => Some(Ask::Minimize),
            "maximize" => Some(Ask::Maximize),
            "close" => Some(Ask::Close),
            "state" => Some(Ask::State),
            _ => None,
        }
    }
}

/// The system the window runs on, as the page is told it.
pub fn platform() -> &'static str {
    if cfg!(windows) {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    }
}

/// The room at the top left the system's own buttons take where it draws them over the page (macOS's three), in
/// the page's pixels.
pub fn safe_left(framing: Framing) -> u32 {
    if framing == Framing::Overlay { 78 } else { 0 }
}

/// What the page finds as `window.moonglassDesktop`.
pub fn described(framing: Framing, id: &str) -> Value {
    json!({
        "frame": framing.name(),
        "platform": platform(),
        "id": id,
        "version": env!("CARGO_PKG_VERSION"),
        "safe": { "top": 0, "left": safe_left(framing), "right": 0 },
    })
}

/// The script run in every page before its own: what the window is and how it is framed, and the window's state
/// as it is told later, kept beside it.
pub fn page_setup(framing: Framing, id: &str) -> String {
    format!(
        "(()=>{{const d={};d.state={{maximized:false,fullscreen:false,focused:true}};\
         Object.defineProperty(window,'moonglassDesktop',{{value:d,configurable:false,writable:false}});}})();",
        described(framing, id)
    )
}

/// How the window is, as the page is told it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct State {
    pub framing: Framing,
    pub maximized: bool,
    pub fullscreen: bool,
    pub focused: bool,
}

/// The script that tells the page how the window is now: `moonglassDesktop` brought up to date (its frame and its
/// state), then the event `moonglass-desktop` with the same.
pub fn state_script(state: State) -> String {
    let detail = json!({
        "frame": state.framing.name(),
        "maximized": state.maximized,
        "fullscreen": state.fullscreen,
        "focused": state.focused,
        "safe": { "top": 0, "left": safe_left(state.framing), "right": 0 },
    });
    format!(
        "(()=>{{const t={detail};const d=window.moonglassDesktop;if(d){{d.frame=t.frame;d.safe=t.safe;\
         d.state={{maximized:t.maximized,fullscreen:t.fullscreen,focused:t.focused}};}}\
         window.dispatchEvent(new CustomEvent('moonglass-desktop',{{detail:t}}));}})();"
    )
}
