//! A built app's folder served on the loopback.

use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::Path;

use moonglass_window::served::{Found, content_type, decode, find, host_is_ours, range_of, read_head};

fn folder(name: &str) -> std::path::PathBuf {
    let root = crate::scratch(name);
    std::fs::write(root.join("index.html"), "<!doctype html><title>App</title>").unwrap();
    std::fs::create_dir_all(root.join("chunks")).unwrap();
    std::fs::write(root.join("chunks/main-1.js"), "console.log(1)").unwrap();
    std::fs::create_dir_all(root.join("starter")).unwrap();
    std::fs::write(root.join("starter/index.html"), "starter").unwrap();
    root
}

#[test]
fn a_request_is_read_from_its_head() {
    let lines: Vec<String> =
        ["GET /a%20b/c.js?x=1 HTTP/1.1", "Host: 127.0.0.1:17001", "Range: bytes=0-9", "Connection: close"]
            .iter()
            .map(|one| one.to_string())
            .collect();
    let request = read_head(&lines).unwrap();
    assert_eq!((request.method.as_str(), request.path.as_str()), ("GET", "/a b/c.js"));
    assert_eq!(request.host.as_deref(), Some("127.0.0.1:17001"));
    assert_eq!(request.range.as_deref(), Some("bytes=0-9"));
    assert!(request.close);
    assert!(!read_head(&["GET / HTTP/1.1".to_string()]).unwrap().close, "1.1 keeps the connection");
    assert!(read_head(&["GET / SPDY".to_string()]).is_none());
    assert_eq!(decode("/%2e%2e/x"), Some("/../x".to_string()));
    assert_eq!(decode("/a%00b"), None, "a NUL is no path");
    assert_eq!(decode("/a%zz"), None);
}

#[test]
fn only_this_machines_names_for_the_server_are_answered() {
    assert!(host_is_ours(Some("127.0.0.1:17001"), 17001));
    assert!(host_is_ours(Some("LOCALHOST:17001"), 17001));
    assert!(host_is_ours(Some("[::1]:17001"), 17001));
    // A name of the web that has been pointed at this machine is not the app's.
    assert!(!host_is_ours(Some("rebound.example:17001"), 17001));
    assert!(!host_is_ours(Some("127.0.0.1:17002"), 17001));
    assert!(!host_is_ours(None, 17001));
}

#[test]
fn a_path_is_a_file_under_the_folder_or_the_apps_own_route() {
    let root = folder("find");
    assert_eq!(find(&root, "/"), Found::File(root.join("index.html")));
    assert_eq!(find(&root, "/chunks/main-1.js"), Found::File(root.join("chunks/main-1.js")));
    assert_eq!(find(&root, "/starter/"), Found::File(root.join("starter/index.html")));
    assert_eq!(find(&root, "/orders/42"), Found::File(root.join("index.html")), "a route of the app's");
    assert_eq!(find(&root, "/chunks/gone.js"), Found::Missing, "a file that is not there is not the app");
    assert_eq!(find(&root, "/../secret.txt"), Found::Refused);
    assert_eq!(find(&root, "/chunks/../../x"), Found::Refused);
    assert_eq!(find(&root, "/C:/Windows/win.ini"), Found::Refused);
    assert_eq!(find(&root, "/a\\..\\b"), Found::Refused);
}

#[test]
fn each_file_is_served_as_what_it_is() {
    for (name, kind) in [
        ("index.html", "text/html; charset=utf-8"),
        ("main.js", "text/javascript; charset=utf-8"),
        ("app.CSS", "text/css; charset=utf-8"),
        ("layout.wasm", "application/wasm"),
        ("mark.svg", "image/svg+xml"),
        ("clip.mp4", "video/mp4"),
        ("shader.wgsl", "text/plain; charset=utf-8"),
        ("blob", "application/octet-stream"),
    ] {
        assert_eq!(content_type(Path::new(name)), kind, "{name}");
    }
}

#[test]
fn a_range_is_the_bytes_asked_for_within_the_file() {
    assert_eq!(range_of("bytes=0-9", 100), Some((0, 9)));
    assert_eq!(range_of("bytes=90-", 100), Some((90, 99)));
    assert_eq!(range_of("bytes=-10", 100), Some((90, 99)));
    assert_eq!(range_of("bytes=-1000", 100), Some((0, 99)));
    assert_eq!(range_of("bytes=50-1000", 100), Some((50, 99)));
    assert_eq!(range_of("bytes=100-", 100), None);
    assert_eq!(range_of("bytes=9-0", 100), None);
    assert_eq!(range_of("bytes=0-1,5-6", 100), None, "one range at a time");
    assert_eq!(range_of("lines=0-1", 100), None);
}

fn ask(port: u16, request: &str) -> String {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    let mut said = String::new();
    stream.read_to_string(&mut said).unwrap();
    said
}

#[test]
fn the_folder_is_served_to_this_machine_as_a_browser_asks() {
    let root = folder("serve");
    let listener = moonglass_window::served::bind(&[0]).unwrap();
    let port = listener.local_addr().unwrap().port();
    moonglass_window::served::serve(listener, root);
    let get = |path: &str, host: &str, more: &str| {
        ask(port, &format!("GET {path} HTTP/1.1\r\nHost: {host}\r\n{more}Connection: close\r\n\r\n"))
    };
    let here = format!("127.0.0.1:{port}");
    let page = get("/", &here, "");
    assert!(page.starts_with("HTTP/1.1 200 OK\r\n") && page.ends_with("<title>App</title>"), "{page}");
    assert!(page.contains("content-type: text/html; charset=utf-8\r\n"));
    assert!(get("/orders/42", &format!("localhost:{port}"), "").ends_with("<title>App</title>"));
    let script = get("/chunks/main-1.js", &here, "");
    assert!(script.contains("text/javascript") && script.ends_with("console.log(1)"), "{script}");
    let part = get("/chunks/main-1.js", &here, "Range: bytes=8-\r\n");
    assert!(part.starts_with("HTTP/1.1 206 ") && part.ends_with("log(1)"), "{part}");
    assert!(part.contains("content-range: bytes 8-13/14\r\n"), "{part}");
    assert!(get("/chunks/gone.js", &here, "").starts_with("HTTP/1.1 404 "));
    assert!(get("/%2e%2e/%2e%2e/etc/passwd", &here, "").starts_with("HTTP/1.1 403 "));
    assert!(get("/", &format!("rebound.example:{port}"), "").starts_with("HTTP/1.1 421 "));
    let posted = ask(
        port,
        &format!("POST / HTTP/1.1\r\nHost: {here}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n"),
    );
    assert!(posted.starts_with("HTTP/1.1 405 "), "{posted}");
    let head = ask(port, &format!("HEAD / HTTP/1.1\r\nHost: {here}\r\nConnection: close\r\n\r\n"));
    assert!(head.starts_with("HTTP/1.1 200 ") && head.ends_with("\r\n\r\n"), "a head has no body: {head}");
}

#[test]
fn one_connection_is_kept_for_many_requests() {
    let root = folder("keptalive");
    let listener = moonglass_window::served::bind(&[0]).unwrap();
    let port = listener.local_addr().unwrap().port();
    moonglass_window::served::serve(listener, root);
    let here = format!("127.0.0.1:{port}");
    let said = ask(
        port,
        &format!(
            "GET / HTTP/1.1\r\nHost: {here}\r\n\r\nGET /chunks/main-1.js HTTP/1.1\r\nHost: {here}\r\nConnection: close\r\n\r\n"
        ),
    );
    assert_eq!(said.matches("HTTP/1.1 200 OK").count(), 2, "{said}");
    assert!(said.contains("connection: keep-alive") && said.ends_with("console.log(1)"));
}
