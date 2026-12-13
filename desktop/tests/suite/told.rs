//! What the window and the page say to each other.

use moonglass_window::told::{Ask, Edge, Framing, State, described, page_setup, state_script};

#[test]
fn the_page_asks_for_what_a_title_bar_would_do() {
    for (message, ask) in [
        (r#"{"window":"drag"}"#, Ask::Drag),
        (r#"{"window":"minimize"}"#, Ask::Minimize),
        (r#"{"window":"maximize"}"#, Ask::Maximize),
        (r#"{"window":"close"}"#, Ask::Close),
        (r#"{"window":"state"}"#, Ask::State),
        (r#"{"window":{"resize":"n"}}"#, Ask::Resize(Edge::North)),
        (r#"{"window":{"resize":"se"}}"#, Ask::Resize(Edge::SouthEast)),
        (r#"{"window":{"resize":"w"}}"#, Ask::Resize(Edge::West)),
        (r#"{"window":{"chrome":true}}"#, Ask::Chrome(true)),
        (r#"{"window":{"chrome":false}}"#, Ask::Chrome(false)),
    ] {
        assert_eq!(Ask::from_message(message), Some(ask), "{message}");
    }
}

#[test]
fn anything_else_a_page_sends_is_ignored() {
    for message in [
        "",
        "close",
        r#"{"window":"quit"}"#,
        r#"{"window":{"resize":"up"}}"#,
        r#"{"window":{"chrome":"yes"}}"#,
        r#"{"window":{"run":"rm -rf /"}}"#,
        r#"{"other":"close"}"#,
        r#"{"window":["close"]}"#,
    ] {
        assert_eq!(Ask::from_message(message), None, "{message}");
    }
}

#[test]
fn the_page_is_told_what_the_window_is_before_its_own_script_runs() {
    let told = described(Framing::Page, "argofab");
    assert_eq!(told["frame"], "page");
    assert_eq!(told["id"], "argofab");
    assert_eq!(told["version"], env!("CARGO_PKG_VERSION"));
    assert!(["windows", "linux", "macos"].contains(&told["platform"].as_str().unwrap()));
    assert_eq!(told["safe"]["left"], 0);
    // macOS's three buttons sit over the page's top left corner, and the page is told the room they take.
    assert_eq!(described(Framing::Overlay, "a")["safe"]["left"], 78);
    let script = page_setup(Framing::System, "argofab");
    assert!(script.contains("'moonglassDesktop'") && script.contains(r#""frame":"system""#), "{script}");
    assert!(script.contains("writable:false"), "a page cannot put another in its place: {script}");
}

#[test]
fn the_page_is_told_how_the_window_is_by_an_event() {
    let script =
        state_script(State { framing: Framing::Page, maximized: true, fullscreen: false, focused: false });
    assert!(script.contains("CustomEvent('moonglass-desktop'"), "{script}");
    assert!(script.contains(r#""maximized":true"#) && script.contains(r#""focused":false"#), "{script}");
    assert!(script.contains(r#""frame":"page""#), "{script}");
}

#[test]
fn a_probe_reads_only_what_its_page_found() {
    let found = moonglass_window::probe_of(r#"{"probe":{"title":"x","desktop":true}}"#).unwrap();
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(&found).unwrap(),
        serde_json::json!({"title":"x","desktop":true})
    );
    assert_eq!(moonglass_window::probe_of(r#"{"probe":"x"}"#), None);
    assert_eq!(moonglass_window::probe_of(r#"{"window":"close"}"#), None);
}
