//! One window for each app.

use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::mpsc;
use std::time::Duration;

use moonglass_window::single::{Found, answer, asking, find, hear};

#[test]
fn a_second_opening_is_answered_only_for_the_same_app() {
    assert_eq!(answer(&asking("argofab"), "argofab").as_deref(), Some("moonglass-window focused argofab\n"));
    assert_eq!(answer(&asking("argofab"), "motorworks"), None, "another app's opening is not this window's");
    assert_eq!(answer("GET / HTTP/1.1", "argofab"), None);
}

#[test]
fn a_second_opening_brings_the_first_window_forward() {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (told, heard) = mpsc::channel();
    hear(listener, "argofab".to_string(), move || told.send(()).unwrap());
    assert!(matches!(find("argofab", port), Found::Focused));
    heard.recv_timeout(Duration::from_secs(5)).expect("the first window was told to come forward");
    // Another app on the same port is not that window.
    assert!(matches!(find("motorworks", port), Found::Alone(why) if why.contains("Another program")));
    assert!(heard.recv_timeout(Duration::from_millis(300)).is_err(), "and it was not brought forward for it");
}

#[test]
fn a_port_held_by_something_else_opens_a_window_anyway_and_says_why() {
    let other = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = other.local_addr().unwrap().port();
    std::thread::spawn(move || {
        for mut stream in other.incoming().flatten() {
            let mut asked = [0u8; 64];
            let _ = stream.read(&mut asked);
            let _ = stream.write_all(b"HTTP/1.1 400 Bad Request\r\n\r\n");
        }
    });
    match find("argofab", port) {
        Found::Alone(why) => assert!(why.contains(&port.to_string()) && why.ends_with('.'), "{why}"),
        _ => panic!("a program that is not the window is not taken for it"),
    }
}

#[test]
fn the_first_window_of_an_app_has_its_port() {
    // A port nobody holds, found by holding it and letting it go: this test alone uses it.
    let port = TcpListener::bind(("127.0.0.1", 0)).unwrap().local_addr().unwrap().port();
    match find("argofab", port) {
        Found::First(listener) => assert_eq!(listener.local_addr().unwrap().port(), port),
        _ => panic!("nothing held the port, so this window is the first"),
    }
}
