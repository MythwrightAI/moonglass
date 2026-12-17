//! What the window is asked for on its command line, read into plain values. A word it does not take is refused in
//! a sentence, since one misspelt would otherwise be passed over.

use std::path::PathBuf;

use crate::saving::Saving;

/// What the window shows.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Source {
    /// A page at an address something else serves (`--url`), such as an app's own server.
    Url(String),
    /// A built app's folder, served by the window itself on this machine's loopback (`--dist`).
    Dist(PathBuf),
}

/// Who draws the top of the window, as asked.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum FrameAsked {
    /// The system's title bar until the page claims the top for its own chrome (`desktopChrome()`), and the page's
    /// from then on, remembered for the next opening.
    #[default]
    Auto,
    /// The page's from the first frame (`--frame page`).
    Page,
    /// The system's always; a page's claim is refused (`--frame system`).
    System,
}

/// The window's arguments.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Asked {
    pub help: bool,
    pub version: bool,
    pub source: Option<Source>,
    /// The app's id (`--id`): what its place, its storage and its one instance are kept by.
    pub id: Option<String>,
    pub title: Option<String>,
    /// A PNG the window and the taskbar show (`--icon`).
    pub icon: Option<PathBuf>,
    pub frame: FrameAsked,
    /// The loopback port a `--dist` folder is served on (`--port`); else one kept for the app.
    pub port: Option<u16>,
    /// Origins beyond its own a `--dist` app's page may reach (`--reach`, repeated): an extension's service.
    pub reach: Vec<String>,
    /// The web view's developer tools may be opened (`--devtools`).
    pub devtools: bool,
    /// Opened unseen, the page loaded and asked one thing over the window's channel, then closed with what was found
    /// said on standard output (`--probe`): a check of the whole program with no window on anyone's screen.
    pub probe: bool,
    /// Where a file the page saves goes (`--save`): Downloads, or where the system's dialog asks.
    pub save: Saving,
}

impl Asked {
    pub fn read(args: &[String]) -> Result<Asked, String> {
        let mut asked = Asked::default();
        let mut args = args.iter().map(String::as_str);
        while let Some(arg) = args.next() {
            // `--name=value` is taken as `--name value`.
            let (name, inline) = match arg.split_once('=') {
                Some((name, value)) if name.starts_with("--") => (name, Some(value)),
                _ => (arg, None),
            };
            let mut value = |what: &str| -> Result<String, String> {
                inline
                    .or_else(|| args.next())
                    .filter(|value| !value.trim().is_empty() && !value.starts_with("--"))
                    .map(str::to_string)
                    .ok_or_else(|| format!("`{name}` needs {what} after it."))
            };
            match name {
                "--help" | "-h" => asked.help = true,
                "--version" | "-V" => asked.version = true,
                "--devtools" => asked.devtools = true,
                "--probe" => asked.probe = true,
                "--url" => {
                    let url = value("the app's address, such as `--url http://127.0.0.1:7794`")?;
                    if origin(&url).is_none() {
                        return Err(format!(
                            "`{url}` is not an address the window can open: give one that starts with http:// or https://, such as http://127.0.0.1:7794."
                        ));
                    }
                    asked.set_source(Source::Url(url.trim().to_string()))?;
                }
                "--dist" => {
                    let folder = PathBuf::from(value("a built app's folder, such as `--dist dist`")?);
                    asked.set_source(Source::Dist(folder))?;
                }
                "--id" => {
                    let id = value("the app's id, such as `--id argofab`")?;
                    if !is_id(&id) {
                        return Err(format!(
                            "`{id}` is not an app id: use small letters, digits, dots, dashes and underscores, starting with a letter or digit, at most 64 of them."
                        ));
                    }
                    asked.id = Some(id);
                }
                "--reach" => {
                    let said =
                        value("an origin the page may reach, such as `--reach https://www.googleapis.com`")?;
                    if !crate::served::may_reach(&said) {
                        return Err(format!(
                            "`--reach {said}` is not an origin the page may reach: give one origin of https (or http on this machine), such as https://www.googleapis.com, with no path."
                        ));
                    }
                    asked.reach.push(said);
                }
                "--save" => {
                    let said = value("`downloads` or `ask`")?;
                    asked.save = Saving::named(&said).ok_or_else(|| {
                        format!(
                            "`--save {said}` is not a way to save: it is `downloads` (the system's Downloads folder) or `ask` (the system's dialog asks where)."
                        )
                    })?;
                }
                "--title" => asked.title = Some(value("the window's title")?),
                "--icon" => asked.icon = Some(PathBuf::from(value("a PNG file")?)),
                "--frame" => {
                    asked.frame = match value("`auto`, `page` or `system`")?.as_str() {
                        "auto" => FrameAsked::Auto,
                        "page" => FrameAsked::Page,
                        "system" => FrameAsked::System,
                        other => {
                            return Err(format!(
                                "`--frame {other}` is not a frame: it is `auto` (the system's until the page draws its own), `page` or `system`."
                            ));
                        }
                    }
                }
                "--port" => {
                    let said = value("a port, such as `--port 17940`")?;
                    match said.parse::<u16>() {
                        Ok(port) if port >= 1024 => asked.port = Some(port),
                        _ => {
                            return Err(format!(
                                "`--port {said}` is not a port the window can serve on: give one from 1024 to 65535."
                            ));
                        }
                    }
                }
                other => {
                    return Err(format!(
                        "`{other}` is not something the window takes; `--help` says what it does."
                    ));
                }
            }
        }
        if !asked.reach.is_empty() && !matches!(asked.source, Some(Source::Dist(_))) {
            return Err(
                "`--reach` widens what a `--dist` folder's pages may reach: an app at a `--url` says its own policy.".to_string()
            );
        }
        if asked.port.is_some() && !matches!(asked.source, Some(Source::Dist(_))) {
            return Err(
                "`--port` is the port a `--dist` folder is served on: give it with `--dist`.".to_string()
            );
        }
        if asked.source.is_none() && !asked.help && !asked.version {
            return Err(
                "Say what the window shows: `--url http://127.0.0.1:7794` for an app served already, or `--dist <folder>` for a built app's folder."
                    .to_string(),
            );
        }
        Ok(asked)
    }

    fn set_source(&mut self, source: Source) -> Result<(), String> {
        if self.source.is_some() {
            return Err("Give the window one of `--url` and `--dist`, once.".to_string());
        }
        self.source = Some(source);
        Ok(())
    }

    /// The app's id: as asked, else made from the title, else from what is shown (a folder's name, where it is not
    /// only `dist` or `build`, else its parent's; an address's host and port).
    pub fn app_id(&self) -> String {
        if let Some(id) = &self.id {
            return id.clone();
        }
        let from = match (&self.title, &self.source) {
            (Some(title), _) => title.clone(),
            (None, Some(Source::Dist(folder))) => {
                let whole = std::path::absolute(folder).unwrap_or_else(|_| folder.clone());
                let mut names = whole.iter().rev().map(|name| name.to_string_lossy().to_string());
                let last = names.next().unwrap_or_default();
                if matches!(last.as_str(), "dist" | "build" | "out" | "public" | "www") {
                    names.next().unwrap_or(last)
                } else {
                    last
                }
            }
            (None, Some(Source::Url(url))) => origin(url)
                .map(|origin| origin.split("://").nth(1).unwrap_or_default().to_string())
                .unwrap_or_default(),
            (None, None) => String::new(),
        };
        let id = slug(&from);
        if id.is_empty() { "app".to_string() } else { id }
    }
}

/// Whether `id` is an app id: what is kept on disk under its name, so nothing that reads as a path.
pub fn is_id(id: &str) -> bool {
    let mut chars = id.chars();
    chars.next().is_some_and(|first| first.is_ascii_lowercase() || first.is_ascii_digit())
        && id.len() <= 64
        && chars.all(|one| one.is_ascii_lowercase() || one.is_ascii_digit() || matches!(one, '.' | '-' | '_'))
}

/// Words made into an id: small letters and digits, a dash for each run of anything else.
pub fn slug(words: &str) -> String {
    let mut out = String::new();
    for one in words.chars().flat_map(char::to_lowercase) {
        if one.is_ascii_lowercase() || one.is_ascii_digit() {
            out.push(one);
        } else if !out.is_empty() && !out.ends_with('-') {
            out.push('-');
        }
    }
    let out = out.trim_end_matches('-');
    out.chars().take(64).collect::<String>().trim_end_matches('-').to_string()
}

/// An address's origin, `scheme://host:port` with the host in small letters and the port always said: what the
/// window compares a page it is asked to go to with. `None` for anything not http or https.
pub fn origin(url: &str) -> Option<String> {
    let url = url.trim();
    let (scheme, rest) = url.split_once("://")?;
    let scheme = scheme.to_ascii_lowercase();
    let default = match scheme.as_str() {
        "http" => 80,
        "https" => 443,
        _ => return None,
    };
    let authority = rest.split(['/', '?', '#']).next()?;
    // Whoever is named before an `@` is not where it goes, and an address that names one is not the app's.
    if authority.is_empty() || authority.contains('@') || authority.contains('\\') {
        return None;
    }
    let (host, port) = if let Some(inside) = authority.strip_prefix('[') {
        let (host, after) = inside.split_once(']')?;
        let port = match after.strip_prefix(':') {
            Some(port) => port.parse::<u16>().ok()?,
            None if after.is_empty() => default,
            None => return None,
        };
        (format!("[{}]", host.to_ascii_lowercase()), port)
    } else {
        match authority.rsplit_once(':') {
            Some((host, port)) => (host.to_ascii_lowercase(), port.parse::<u16>().ok()?),
            None => (authority.to_ascii_lowercase(), default),
        }
    };
    if host.is_empty() {
        return None;
    }
    Some(format!("{scheme}://{host}:{port}"))
}
