//! The page is never navigated away from the app's origin.

use moonglass_window::going::{Going, going, may_go_outside, opener};

#[test]
fn the_window_goes_only_to_the_app_it_was_opened_for() {
    use Going::{Here, Nowhere, Outside};
    let app = "http://127.0.0.1:7794";
    for (to, expected) in [
        ("http://127.0.0.1:7794/", Here),
        ("http://127.0.0.1:7794/editor/parts?x=1#y", Here),
        ("HTTP://127.0.0.1:7794/", Here),
        ("about:blank", Here),
        // A page written into a frame: the web view asks of it here, and no window can be sent to one.
        ("about:srcdoc", Here),
        // Only a blank page beside the app's own (0.47.1).
        ("about:config", Nowhere),
        ("data:text/html,<p>made by the page</p>", Nowhere),
        ("DATA:text/html,x", Nowhere),
        ("blob:http://127.0.0.1:7794/6c1f", Here),
        // Another port of this machine is another program's.
        ("http://127.0.0.1:7791/", Outside),
        ("http://localhost:7794/", Outside),
        ("https://example.com/a/page", Outside),
        ("mailto:someone@example.com", Outside),
        // Names that only look like the app's: no address at all, since neither has a port that is one.
        ("http://127.0.0.1:7794.example.com/", Nowhere),
        ("http://127.0.0.1:7794@example.com/", Nowhere),
        ("blob:https://example.com/6c1f", Nowhere),
        ("file:///etc/passwd", Nowhere),
        ("javascript:alert(1)", Nowhere),
        ("ms-settings:", Nowhere),
        ("", Nowhere),
    ] {
        assert_eq!(going(app, to), expected, "{to}");
    }
}

#[test]
fn an_app_at_its_default_port_is_the_same_app_said_either_way() {
    assert_eq!(going("https://app.example:443", "https://app.example/x"), Going::Here);
    assert_eq!(going("https://app.example:443", "http://app.example/x"), Going::Outside, "another scheme");
}

#[test]
fn only_an_address_of_the_web_or_a_mail_address_whole_is_handed_outside() {
    for good in [
        "https://example.com/a/page?x=1#y",
        "http://example.com/",
        "mailto:someone@example.com",
        "MAILTO:a@b.c",
    ] {
        assert!(may_go_outside(good), "{good}");
    }
    for bad in [
        "file:///etc/passwd",
        "javascript:alert(1)",
        "ms-settings:",
        "C:\\Windows\\System32\\calc.exe",
        "https://example.com/a b",
        "https://example.com/\tx",
        "https://example.com/\nx",
        "https://example.com/\"x",
        "https://example.com/'x",
        "https://example.com/`x`",
        "https://example.com/^x",
        "https://example.com/|x",
        "mailto:-oProxyCommand=x",
        "mailto:nobody",
        "https:",
        "",
    ] {
        assert!(!may_go_outside(bad), "{bad}");
    }
}

#[test]
fn an_address_is_opened_by_the_systems_opener_never_by_rundll32() {
    let (program, args) = opener();
    assert_ne!(program, "rundll32");
    assert!(args.is_empty(), "the address is the one argument");
}
