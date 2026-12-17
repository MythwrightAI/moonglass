//! What the window and the page say to each other.

use moonglass_window::told::{
    Ask, Edge, Framing, State, described, new_word, outside_of, page_setup, said, saved_script, state_script,
};

fn json(text: &str) -> serde_json::Value {
    serde_json::from_str(text).unwrap()
}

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
        assert_eq!(Ask::of(&json(message)), Some(ask), "{message}");
    }
}

#[test]
fn anything_else_a_page_sends_is_ignored() {
    for message in [
        r#""close""#,
        "[]",
        r#"{"window":"quit"}"#,
        r#"{"window":{"resize":"up"}}"#,
        r#"{"window":{"chrome":"yes"}}"#,
        r#"{"window":{"run":"rm -rf /"}}"#,
        r#"{"other":"close"}"#,
        r#"{"window":["close"]}"#,
    ] {
        assert_eq!(Ask::of(&json(message)), None, "{message}");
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
    let script = page_setup(Framing::System, "argofab", "w0rd");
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
    let found = moonglass_window::probe_of(&json(r#"{"window":{"probe":{"title":"x","desktop":true}}}"#));
    assert_eq!(json(&found.unwrap()), serde_json::json!({"title":"x","desktop":true}));
    assert_eq!(moonglass_window::probe_of(&json(r#"{"window":{"probe":"x"}}"#)), None);
    assert_eq!(moonglass_window::probe_of(&json(r#"{"window":"close"}"#)), None);
}

#[test]
fn the_window_hears_its_own_page_and_no_page_in_a_frame() {
    let word = new_word();
    assert!(word.len() == 32 && word != new_word(), "each window has its own: {word}");
    let sent = |word: &str| serde_json::json!({"window": "close", "word": word}).to_string();
    assert_eq!(said(&sent(&word), &word).and_then(|said| Ask::of(&said)), Some(Ask::Close));
    // A page in a frame reaches the same channel on some systems, and has no way to know the word.
    for message in [
        sent("guess"),
        sent(""),
        r#"{"window":"close"}"#.to_string(),
        r#"{"window":{"outside":"https://example.com/"}}"#.to_string(),
        r#"{"window":"close","word":7}"#.to_string(),
        word.clone(),
        String::new(),
    ] {
        assert_eq!(said(&message, &word), None, "{message}");
    }
    let script = page_setup(Framing::Page, "argofab", &word);
    assert!(script.starts_with("(()=>{if(window.top!==window)return;"), "a frame is told nothing: {script}");
    assert!(script.contains(&format!(r#"word:"{word}""#)), "{script}");
}

#[test]
fn a_page_in_a_frame_makes_no_connection_of_its_own_and_the_apps_page_may() {
    use moonglass_window::told::FRAME_MANNERS;
    assert!(FRAME_MANNERS.contains("if (window.top === window) return;"), "the app's own page keeps it");
    assert!(FRAME_MANNERS.contains("'RTCPeerConnection'"));
}

#[test]
fn an_address_to_open_outside_is_read_whole_or_not_at_all() {
    let asked = json(r#"{"window":{"outside":"https://example.com/"}}"#);
    assert_eq!(outside_of(&asked), Some("https://example.com/"));
    assert_eq!(Ask::of(&asked), None);
    assert_eq!(outside_of(&json(r#"{"window":{"outside":7}}"#)), None);
    assert_eq!(outside_of(&json(r#"{"window":"outside"}"#)), None);
}

#[test]
fn a_file_saved_is_told_to_the_page_by_its_name_as_data() {
    let script = saved_script("a \"quoted\" name.csv", true, "Plans", false);
    assert!(
        script.contains(r#""name":"a \"quoted\" name.csv""#)
            && script.contains(r#""saved":true"#)
            && script.contains(r#""folder":"Plans""#)
            && script.contains(r#""missed":false"#),
        "{script}"
    );
}

#[test]
fn the_page_says_where_a_file_it_saves_goes_as_the_person_chose() {
    use moonglass_window::saving::Saving;
    assert_eq!(Ask::of(&json(r#"{"window":{"save":"ask"}}"#)), Some(Ask::Save(Saving::Ask)));
    assert_eq!(Ask::of(&json(r#"{"window":{"save":"downloads"}}"#)), Some(Ask::Save(Saving::Downloads)));
    for other in
        [r#"{"window":{"save":"anywhere"}}"#, r#"{"window":{"save":true}}"#, r#"{"window":{"save":"/etc"}}"#]
    {
        assert_eq!(Ask::of(&json(other)), None, "{other}");
    }
}
