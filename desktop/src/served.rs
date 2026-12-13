//! A built app's folder served on this machine's loopback, to the window and to nothing else that asks otherwise.
//!
//! Only `GET` and `HEAD` of a file under the folder, asked of `127.0.0.1` or `localhost` at the port it serves on
//! (a page of the web that names this port through a name of its own is refused: rebinding a name gets nothing).
//! A path that has no file and no extension is the app's own route, answered with its `index.html`. A range is
//! answered as one, which a video needs to be played and sought.

use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Component, Path, PathBuf};
use std::time::Duration;

/// A request's head, as far as the server reads it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Request {
    pub method: String,
    /// The path, decoded, with no query.
    pub path: String,
    pub host: Option<String>,
    pub range: Option<String>,
    pub close: bool,
}

/// Reads a request's head: its first line and the headers kept.
pub fn read_head(lines: &[String]) -> Option<Request> {
    let mut first = lines.first()?.split_whitespace();
    let method = first.next()?.to_string();
    let target = first.next()?;
    let version = first.next()?;
    if !version.starts_with("HTTP/1.") {
        return None;
    }
    let path = decode(target.split(['?', '#']).next()?)?;
    let mut request = Request { method, path, host: None, range: None, close: version == "HTTP/1.0" };
    for line in &lines[1..] {
        let Some((name, value)) = line.split_once(':') else {
            continue;
        };
        let value = value.trim().to_string();
        match name.trim().to_ascii_lowercase().as_str() {
            "host" => request.host = Some(value),
            "range" => request.range = Some(value),
            "connection" => request.close = value.eq_ignore_ascii_case("close"),
            _ => {}
        }
    }
    Some(request)
}

/// A path's `%XX` decoded; `None` where what it comes to is not text or holds a NUL.
pub fn decode(path: &str) -> Option<String> {
    let bytes = path.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while at < bytes.len() {
        if bytes[at] == b'%' {
            let hex = std::str::from_utf8(bytes.get(at + 1..at + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            at += 3;
        } else {
            out.push(bytes[at]);
            at += 1;
        }
    }
    let text = String::from_utf8(out).ok()?;
    (!text.contains('\0')).then_some(text)
}

/// Whether a request names this server as it is reached on this machine.
pub fn host_is_ours(host: Option<&str>, port: u16) -> bool {
    host.is_some_and(|host| {
        let host = host.to_ascii_lowercase();
        ["127.0.0.1", "localhost", "[::1]"].iter().any(|name| host == format!("{name}:{port}"))
    })
}

/// What a path comes to under the folder: a file, the app's `index.html` for a route of its own, or nothing.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Found {
    File(PathBuf),
    Missing,
    /// A path that reaches outside the folder, or names what no file may be.
    Refused,
}

pub fn find(root: &Path, path: &str) -> Found {
    let relative = path.trim_start_matches('/');
    let mut under = PathBuf::from(root);
    for part in Path::new(relative).components() {
        match part {
            Component::Normal(name) => {
                let name = name.to_string_lossy();
                // A drive's letter or a stream's name on Windows, and a folder separator of Windows' own.
                if name.contains(':') || name.contains('\\') {
                    return Found::Refused;
                }
                under.push(&*name);
            }
            Component::CurDir => {}
            _ => return Found::Refused,
        }
    }
    if under.is_dir() {
        under.push("index.html");
    }
    if under.is_file() {
        return if inside(root, &under) { Found::File(under) } else { Found::Refused };
    }
    let last = relative.rsplit('/').next().unwrap_or_default();
    let index = root.join("index.html");
    if !last.contains('.') && index.is_file() {
        if inside(root, &index) { Found::File(index) } else { Found::Refused }
    } else {
        Found::Missing
    }
}

/// Whether a file is inside the folder once every link on the way to either is followed (0.47.1): a name checked one
/// part at a time says nothing of a link in the folder that leads out of it.
pub fn inside(root: &Path, file: &Path) -> bool {
    match (file.canonicalize(), root.canonicalize()) {
        (Ok(file), Ok(root)) => file.starts_with(&root) && file != root,
        _ => false,
    }
}

/// What a page served from the folder may load and reach (0.47.1): its own origin, pictures, media and fonts made on
/// the page, workers from its own code, and the origins the app names (`--reach`, an extension's service) for
/// scripts, frames and requests. Nothing is embedded as an object, the page is in no one's frame, and a form or a
/// `<base>` goes nowhere else.
pub fn policy(reach: &[String]) -> String {
    let more: String = reach.iter().map(|one| format!(" {one}")).collect();
    format!(
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'{more}; style-src 'self' 'unsafe-inline'; \
         img-src 'self' data: blob:{more}; media-src 'self' data: blob:; font-src 'self' data:; \
         worker-src 'self' blob:; connect-src 'self'{more}; frame-src 'self' blob: data:{more}; object-src 'none'; \
         base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    )
}

/// Whether an address is one origin the app may name for its page to reach: `https`, or `http` on this machine, said
/// as an origin and nothing more, so it cannot add a word of its own to the policy.
pub fn may_reach(said: &str) -> bool {
    let plain = said
        .chars()
        .all(|one| one.is_ascii_lowercase() || one.is_ascii_digit() || matches!(one, '.' | ':' | '/' | '-'));
    let whole =
        crate::asked::origin(said).is_some_and(|origin| origin == said || origin == format!("{said}:443"));
    plain
        && whole
        && (said.starts_with("https://")
            || said.starts_with("http://127.0.0.1:")
            || said.starts_with("http://localhost:"))
}

/// The content type a file is served with, by its extension.
pub fn content_type(path: &Path) -> &'static str {
    let extension =
        path.extension().map(|one| one.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    match extension.as_str() {
        "html" | "htm" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" | "map" => "application/json",
        "wasm" => "application/wasm",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "ico" => "image/x-icon",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "txt" | "md" | "wgsl" | "glsl" | "csv" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

/// A range asked for, against a file's length: the first byte and the last, both kept; `None` where it cannot be had.
pub fn range_of(asked: &str, length: u64) -> Option<(u64, u64)> {
    let spec = asked.trim().strip_prefix("bytes=")?;
    if spec.contains(',') || length == 0 {
        return None;
    }
    let (start, end) = spec.split_once('-')?;
    let (start, end) = match (start.trim(), end.trim()) {
        ("", "") => return None,
        ("", last) => {
            let last: u64 = last.parse().ok()?;
            (length.saturating_sub(last.min(length)), length - 1)
        }
        (start, "") => (start.parse().ok()?, length - 1),
        (start, end) => (start.parse().ok()?, end.parse::<u64>().ok()?.min(length - 1)),
    };
    (start <= end && start < length).then_some((start, end))
}

/// Binds the first of `ports` that is free on the loopback.
pub fn bind(ports: &[u16]) -> io::Result<TcpListener> {
    let mut last = io::Error::new(io::ErrorKind::InvalidInput, "no port to serve on");
    for port in ports {
        match TcpListener::bind(("127.0.0.1", *port)) {
            Ok(listener) => return Ok(listener),
            Err(err) => last = err,
        }
    }
    Err(last)
}

/// Serves `root` on `listener` for as long as the program runs, a thread for each connection.
pub fn serve(listener: TcpListener, root: PathBuf, reach: Vec<String>) {
    let port = listener.local_addr().map(|at| at.port()).unwrap_or_default();
    let policy: std::sync::Arc<str> = policy(&reach).into();
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let root = root.clone();
            let policy = policy.clone();
            std::thread::spawn(move || {
                let _ = connection(stream, &root, port, &policy);
            });
        }
    });
}

fn connection(stream: TcpStream, root: &Path, port: u16, policy: &str) -> io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(30)))?;
    let mut reader = BufReader::new(stream.try_clone()?);
    let mut out = stream;
    loop {
        let mut lines = Vec::new();
        let mut size = 0;
        loop {
            let mut line = String::new();
            if reader.read_line(&mut line)? == 0 {
                return Ok(());
            }
            size += line.len();
            if size > 32 * 1024 {
                return answer_plain(&mut out, 431, "Request Header Fields Too Large", true);
            }
            let line = line.trim_end_matches(['\r', '\n']).to_string();
            if line.is_empty() {
                break;
            }
            lines.push(line);
        }
        let Some(request) = read_head(&lines) else {
            return answer_plain(&mut out, 400, "Bad Request", true);
        };
        if !host_is_ours(request.host.as_deref(), port) {
            return answer_plain(&mut out, 421, "Misdirected Request", true);
        }
        let head_only = request.method == "HEAD";
        if !head_only && request.method != "GET" {
            answer_plain(&mut out, 405, "Method Not Allowed", request.close)?;
        } else {
            match find(root, &request.path) {
                Found::File(path) => {
                    answer_file(&mut out, &path, request.range.as_deref(), head_only, request.close, policy)?
                }
                Found::Missing => answer_plain(&mut out, 404, "Not Found", request.close)?,
                Found::Refused => answer_plain(&mut out, 403, "Forbidden", request.close)?,
            }
        }
        if request.close {
            return Ok(());
        }
    }
}

fn answer_plain(out: &mut TcpStream, status: u16, reason: &str, close: bool) -> io::Result<()> {
    let body = format!("{status} {reason}\n");
    write!(
        out,
        "HTTP/1.1 {status} {reason}\r\ncontent-type: text/plain; charset=utf-8\r\ncontent-length: {}\r\n\
         x-content-type-options: nosniff\r\nconnection: {}\r\n\r\n{body}",
        body.len(),
        if close { "close" } else { "keep-alive" }
    )?;
    out.flush()
}

fn answer_file(
    out: &mut TcpStream,
    path: &Path,
    range: Option<&str>,
    head_only: bool,
    close: bool,
    policy: &str,
) -> io::Result<()> {
    let mut file = File::open(path)?;
    let length = file.metadata()?.len();
    let (status, start, end) = match range.map(|asked| range_of(asked, length)) {
        None => (200, 0, length.saturating_sub(1)),
        Some(Some((start, end))) => (206, start, end),
        Some(None) => {
            write!(
                out,
                "HTTP/1.1 416 Range Not Satisfiable\r\ncontent-range: bytes */{length}\r\ncontent-length: 0\r\nconnection: {}\r\n\r\n",
                if close { "close" } else { "keep-alive" }
            )?;
            return out.flush();
        }
    };
    let count = if length == 0 { 0 } else { end - start + 1 };
    let mut head = format!(
        "HTTP/1.1 {status} {}\r\ncontent-type: {}\r\ncontent-length: {count}\r\naccept-ranges: bytes\r\n\
         cache-control: no-cache\r\nx-content-type-options: nosniff\r\ncontent-security-policy: {policy}\r\n\
         connection: {}\r\n",
        if status == 206 { "Partial Content" } else { "OK" },
        content_type(path),
        if close { "close" } else { "keep-alive" }
    );
    if status == 206 {
        head.push_str(&format!("content-range: bytes {start}-{end}/{length}\r\n"));
    }
    head.push_str("\r\n");
    out.write_all(head.as_bytes())?;
    if !head_only && count > 0 {
        file.seek(SeekFrom::Start(start))?;
        io::copy(&mut file.take(count), out)?;
    }
    out.flush()
}
