//! What the window keeps for an app, in a folder of the app's own (by its id): the window's place (`placed`), the
//! web view's storage, and the few things of the app's opening it remembers ([`Remembered`]).
//!
//! The web view's storage is kept by origin, so an app served from a folder is served on the same loopback port
//! each time ([`ports`]): the port it had, else one its id names, else a few beside that.

use std::path::{Path, PathBuf};

use serde_json::{Value, json};

/// The environment variable that names the folder every app's folder is kept in, in place of the system's.
pub const HOME_VAR: &str = "MOONGLASS_WINDOW_HOME";
/// The file in an app's folder with what is remembered of its opening.
pub const FILE: &str = "app.json";

/// The folder every app's folder is kept in: `MOONGLASS_WINDOW_HOME` where it is set; else the user's local
/// application data on Windows (`%LOCALAPPDATA%\moonglass-window`), Application Support on macOS, and the data home
/// on Linux (`~/.local/share/moonglass-window`).
pub fn home(env: impl Fn(&str) -> Option<String>) -> Option<PathBuf> {
    let set = |name: &str| env(name).filter(|value| !value.trim().is_empty()).map(PathBuf::from);
    if let Some(home) = set(HOME_VAR) {
        return Some(home);
    }
    let base = if cfg!(windows) {
        set("LOCALAPPDATA")?
    } else if cfg!(target_os = "macos") {
        set("HOME")?.join("Library").join("Application Support")
    } else {
        set("XDG_DATA_HOME").or_else(|| set("HOME").map(|home| home.join(".local").join("share")))?
    };
    Some(base.join("moonglass-window"))
}

/// An app's own folder, by its id.
pub fn app_folder(home: &Path, id: &str) -> PathBuf {
    home.join(id)
}

/// An app's web view storage and cookies: a folder of its own under its id's, never another app's (0.47.1). An id is
/// never a path (`is_id`), so one app's folder is never inside another's.
pub fn webview_folder(home: &Path, id: &str) -> PathBuf {
    app_folder(home, id).join("webview")
}

/// The name of an app's store where the web view keeps no folder (WKWebView): sixteen bytes made from its id alone
/// (FNV-1a, 128 bits), the same each opening and another for every other id.
pub fn store_of(id: &str) -> [u8; 16] {
    let mut hash: u128 = 0x6c62_272e_07bb_0142_62b8_2175_6295_c58d;
    for byte in id.bytes() {
        hash ^= u128::from(byte);
        hash = hash.wrapping_mul(0x0000_0000_0100_0000_0000_0000_0000_013b);
    }
    hash.to_be_bytes()
}

/// What is remembered of an app's opening.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Remembered {
    /// The page drew the window's top last time, so the window opens with no title bar of the system's.
    pub chrome: bool,
    /// The loopback port its folder was served on last time.
    pub port: Option<u16>,
}

/// Reads what was remembered; anything unreadable is nothing remembered.
pub fn read(text: &str) -> Remembered {
    let Ok(value) = serde_json::from_str::<Value>(text) else {
        return Remembered::default();
    };
    Remembered {
        chrome: value.get("chrome").and_then(Value::as_bool).unwrap_or(false),
        port: value.get("port").and_then(Value::as_u64).and_then(|port| u16::try_from(port).ok()),
    }
}

pub fn written(remembered: Remembered) -> String {
    let mut text =
        serde_json::to_string_pretty(&json!({ "chrome": remembered.chrome, "port": remembered.port }))
            .unwrap_or_default();
    text.push('\n');
    text
}

pub fn load(dir: &Path) -> Remembered {
    std::fs::read_to_string(dir.join(FILE)).map(|text| read(&text)).unwrap_or_default()
}

pub fn save(dir: &Path, remembered: Remembered) -> std::io::Result<()> {
    std::fs::create_dir_all(dir)?;
    put_in_place(&dir.join(FILE), written(remembered).as_bytes())
}

/// Writes a file in one step: whatever reads it reads the old or the new, never half.
pub fn put_in_place(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let name = path.file_name().map(|name| name.to_string_lossy().to_string()).unwrap_or_default();
    let beside = path.with_file_name(format!(".{name}.{}.new", std::process::id()));
    std::fs::write(&beside, bytes)?;
    std::fs::rename(&beside, path).inspect_err(|_| {
        let _ = std::fs::remove_file(&beside);
    })
}

/// A number an id comes to, the same on every machine (FNV-1a): what the ports an app is given are chosen by.
pub fn hashed(id: &str) -> u32 {
    id.bytes().fold(0x811c_9dc5_u32, |hash, byte| (hash ^ u32::from(byte)).wrapping_mul(0x0100_0193))
}

/// Where an app's folder is served: from 17000 to 19999, by its id.
pub const SERVED_FROM: u16 = 17000;
/// Where a window listens for a second opening of its app: from 21000 to 23999, by its id.
pub const ONE_FROM: u16 = 21000;
const SPAN: u32 = 3000;

/// The port of a span its id names.
pub fn named_port(from: u16, id: &str) -> u16 {
    from + u16::try_from(hashed(id) % SPAN).unwrap_or(0)
}

/// The ports to try, in turn, for serving an app's folder: the one asked for alone; else the one it had, the one
/// its id names, and the nine after that one.
pub fn ports(asked: Option<u16>, had: Option<u16>, id: &str) -> Vec<u16> {
    if let Some(port) = asked {
        return vec![port];
    }
    let named = named_port(SERVED_FROM, id);
    let mut ports: Vec<u16> = had.into_iter().collect();
    for step in 0..10 {
        let port = named.saturating_add(step);
        if !ports.contains(&port) {
            ports.push(port);
        }
    }
    ports
}
