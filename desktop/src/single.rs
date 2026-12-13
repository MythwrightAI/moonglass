//! One window for each app: a second opening of an app whose window is open brings that window forward, and ends.
//!
//! The first window of an app listens on a loopback port its id names (`kept::named_port`). Binding a port is one
//! step for the system, so of two openings at once only one has it. An opening that finds the port taken asks
//! whoever has it, in one line, whether it is that app's window; told so, it has been brought forward and the
//! opening ends. Anything else on the port (another program, or nothing that answers) is not the app's window,
//! and the window opens as if alone, saying why on its error stream.

use std::io::{BufRead, BufReader, ErrorKind, Write};
use std::net::{TcpListener, TcpStream};
use std::time::Duration;

const ASKED: &str = "moonglass-window focus";
const ANSWERED: &str = "moonglass-window focused";

/// What a window opening finds of its app.
pub enum Found {
    /// No other window of the app: this one is the first, and hears a second opening on the listener.
    First(TcpListener),
    /// Another window of the app was open, and has been brought forward.
    Focused,
    /// No one window could be made sure of; the sentence says why. The window opens anyway.
    Alone(String),
}

/// The line a second opening sends.
pub fn asking(id: &str) -> String {
    format!("{ASKED} {id}\n")
}

/// The answer to a line heard, given the app's id: `Some` where it is a second opening of this app.
pub fn answer(heard: &str, id: &str) -> Option<String> {
    (heard.trim_end() == asking(id).trim_end()).then(|| format!("{ANSWERED} {id}\n"))
}

/// Looks for another window of the app `id` on `port`, and is the first where there is none.
pub fn find(id: &str, port: u16) -> Found {
    match TcpListener::bind(("127.0.0.1", port)) {
        Ok(listener) => Found::First(listener),
        Err(err) if err.kind() == ErrorKind::AddrInUse => match ask(id, port) {
            Ok(true) => Found::Focused,
            Ok(false) => Found::Alone(format!(
                "Another program has port {port}, where this app's window listens for a second opening, so a second opening will open a second window."
            )),
            Err(err) => Found::Alone(format!(
                "Port {port}, where this app's window listens for a second opening, is taken and did not answer ({err}), so a second opening will open a second window."
            )),
        },
        Err(err) => Found::Alone(format!(
            "Port {port}, where this app's window listens for a second opening, could not be had ({err}), so a second opening will open a second window."
        )),
    }
}

fn ask(id: &str, port: u16) -> std::io::Result<bool> {
    let at = std::net::SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&at, Duration::from_millis(800))?;
    stream.set_read_timeout(Some(Duration::from_secs(2)))?;
    stream.write_all(asking(id).as_bytes())?;
    let mut said = String::new();
    BufReader::new(stream).take_line(&mut said)?;
    Ok(said.trim_end() == format!("{ANSWERED} {id}"))
}

/// Hears second openings on `listener` for as long as the program runs, calling `focus` for each of the app `id`.
pub fn hear(listener: TcpListener, id: String, focus: impl Fn() + Send + 'static) {
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
            let Ok(reading) = stream.try_clone() else {
                continue;
            };
            let mut heard = String::new();
            if BufReader::new(reading).take_line(&mut heard).is_err() {
                continue;
            }
            if let Some(reply) = answer(&heard, &id) {
                let mut stream = stream;
                let _ = stream.write_all(reply.as_bytes());
                focus();
            }
        }
    });
}

/// One line, read no further than a short line's length.
trait TakeLine {
    fn take_line(self, into: &mut String) -> std::io::Result<usize>;
}

impl<R: std::io::Read> TakeLine for BufReader<R> {
    fn take_line(self, into: &mut String) -> std::io::Result<usize> {
        use std::io::Read;
        BufReader::new(self.take(256)).read_line(into)
    }
}
