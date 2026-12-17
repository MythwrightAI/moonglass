//! What the window takes on its command line.

use std::path::PathBuf;

use moonglass_window::asked::{Asked, FrameAsked, Source, is_id, origin, slug};

fn read(args: &[&str]) -> Result<Asked, String> {
    Asked::read(&args.iter().map(|one| one.to_string()).collect::<Vec<_>>())
}

#[test]
fn the_window_opens_an_address_or_serves_a_folder() {
    let url = read(&["--url", "http://127.0.0.1:7794"]).unwrap();
    assert_eq!(url.source, Some(Source::Url("http://127.0.0.1:7794".to_string())));
    let dist = read(&["--dist=dist", "--title", "ArgoFab", "--icon", "icon.png", "--frame", "page"]).unwrap();
    assert_eq!(dist.source, Some(Source::Dist(PathBuf::from("dist"))));
    assert_eq!(dist.title.as_deref(), Some("ArgoFab"));
    assert_eq!(dist.icon, Some(PathBuf::from("icon.png")));
    assert_eq!(dist.frame, FrameAsked::Page);
    assert_eq!(read(&["--dist", "d", "--port", "17940"]).unwrap().port, Some(17940));
    assert!(read(&["--version"]).unwrap().version && read(&["-h"]).unwrap().help, "neither needs a source");
    use moonglass_window::saving::Saving;
    assert_eq!(
        read(&["--dist", "d"]).unwrap().save,
        Saving::Downloads,
        "a file saved goes to Downloads unless asked"
    );
    assert_eq!(read(&["--dist", "d", "--save", "ask"]).unwrap().save, Saving::Ask);
}

#[test]
fn what_it_does_not_take_is_refused_in_a_sentence() {
    for (args, says) in [
        (&["--url", "http://a", "--dist", "d"][..], "one of `--url` and `--dist`"),
        (&["--url"], "`--url` needs"),
        (&["--url", "file:///etc/passwd"], "starts with http:// or https://"),
        (&["--url", "javascript:alert(1)"], "starts with http"),
        (&["--dist", "d", "--frame", "none"], "`--frame none` is not a frame"),
        (&["--dist", "d", "--port", "80"], "from 1024 to 65535"),
        (&["--url", "http://a", "--port", "17940"], "give it with `--dist`"),
        (&["--dist", "d", "--id", "../home"], "is not an app id"),
        (&["--dist", "d", "--no-such-thing"], "`--help` says what it does"),
        (&["--dist", "d", "--reach", "https://example.com/path"], "is not an origin the page may reach"),
        (
            &["--dist", "d", "--reach", "https://example.com; script-src *"],
            "is not an origin the page may reach",
        ),
        (&["--url", "http://a", "--reach", "https://example.com"], "says its own policy"),
        (&["--title", "x"], "Say what the window shows"),
        (&["--dist", "d", "--save", "desktop"], "`--save desktop` is not a way to save"),
        (&["--dist", "d", "--save"], "`--save` needs"),
    ] {
        let err = read(args).unwrap_err();
        assert!(err.contains(says), "{args:?}: {err}");
        assert!(err.ends_with('.'), "a sentence: {err}");
    }
}

#[test]
fn an_apps_id_is_asked_for_or_made_from_what_is_shown() {
    assert_eq!(read(&["--dist", "d", "--id", "argofab"]).unwrap().app_id(), "argofab");
    assert_eq!(
        read(&["--dist", "d", "--title", "Motor Works: Line 2"]).unwrap().app_id(),
        "motor-works-line-2"
    );
    assert_eq!(
        read(&["--dist", "/work/argofab/dist"]).unwrap().app_id(),
        "argofab",
        "a folder named dist is its app's"
    );
    assert_eq!(read(&["--dist", "/work/Shop Editor"]).unwrap().app_id(), "shop-editor");
    assert_eq!(read(&["--url", "http://127.0.0.1:7794/"]).unwrap().app_id(), "127-0-0-1-7794");
    assert!(
        is_id("argofab") && is_id("a.b-c_1") && !is_id("") && !is_id("-a") && !is_id("A") && !is_id("a/b")
    );
    assert!(!is_id(&"a".repeat(65)));
    assert_eq!(slug("  ÅrgoFab!! 2 "), "rgofab-2");
}

#[test]
fn an_origin_is_its_scheme_host_and_port_always_said() {
    for (url, expected) in [
        ("http://127.0.0.1:7794", Some("http://127.0.0.1:7794")),
        ("http://127.0.0.1:7794/a/b?c#d", Some("http://127.0.0.1:7794")),
        ("HTTP://LocalHost:80/", Some("http://localhost:80")),
        ("http://example.com", Some("http://example.com:80")),
        ("https://example.com/x", Some("https://example.com:443")),
        ("http://[::1]:7794/", Some("http://[::1]:7794")),
        ("http://127.0.0.1:7794@example.com/", None),
        ("http://:80/", None),
        ("http://a:notaport/", None),
        ("ftp://example.com", None),
        ("about:blank", None),
        ("", None),
    ] {
        assert_eq!(origin(url).as_deref(), expected, "{url}");
    }
}

#[test]
fn a_dist_app_may_name_the_origins_its_page_reaches() {
    let asked = read(&[
        "--dist",
        "d",
        "--reach",
        "https://www.googleapis.com",
        "--reach=https://accounts.google.com",
    ])
    .unwrap();
    assert_eq!(asked.reach, ["https://www.googleapis.com", "https://accounts.google.com"]);
}
