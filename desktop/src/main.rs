//! The window: `moonglass-window`, around the parts the library tests (`lib.rs` says what it is).

// No console beside the window on Windows. What it says on its streams still reaches whoever reads them (a pipe, a
// terminal that waits for it, a script).
#![cfg_attr(windows, windows_subsystem = "windows")]

use std::cell::RefCell;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::rc::Rc;
use std::time::{Duration, Instant};

use moonglass_window::asked::{Asked, FrameAsked, Source, origin};
use moonglass_window::going::{Going, going, open_outside};
use moonglass_window::placed::{self, Kept, Rect, Screen, Seen};
use moonglass_window::saving::{self, Saving};
use moonglass_window::told::{Ask, Edge, Framing, State};
use moonglass_window::{icon, kept, served, single, told};
use tao::dpi::{LogicalPosition, LogicalSize, PhysicalPosition};
use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::monitor::MonitorHandle;
use tao::window::{Icon, ResizeDirection, Window, WindowBuilder};
use wry::{WebContext, WebViewBuilder};

/// What the window's loop is told from elsewhere: the page, a second opening, the web view.
enum Heard {
    Asked(Ask),
    Focus,
    Title(String),
    Loaded,
    Probed(String),
    /// A file the page saved, by its name, whether it was, and where.
    Saved {
        name: String,
        done: bool,
        path: Option<PathBuf>,
    },
    /// Where the system's dialog said a saved file goes, or nothing where it was closed with none chosen.
    Placed {
        name: String,
        from: PathBuf,
        to: Option<PathBuf>,
    },
}

/// How long a probe waits for its page before it says it never came.
const PROBE_PATIENCE: Duration = Duration::from_secs(30);
/// How long a page that loaded into a window opened for its own chrome has to claim the window's top again.
const CLAIM_PATIENCE: Duration = Duration::from_secs(4);

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let asked = match Asked::read(&args) {
        Ok(asked) => asked,
        Err(err) => {
            eprintln!("error: {err}");
            return ExitCode::from(2);
        }
    };
    if asked.help {
        println!("{}", moonglass_window::help());
        return ExitCode::SUCCESS;
    }
    if asked.version {
        println!("moonglass-window {}", env!("CARGO_PKG_VERSION"));
        return ExitCode::SUCCESS;
    }
    match run(asked) {
        Ok(code) => code,
        Err(err) => {
            eprintln!("error: {err}");
            ExitCode::FAILURE
        }
    }
}

fn run(asked: Asked) -> Result<ExitCode, String> {
    let id = asked.app_id();
    let home = kept::home(|name| std::env::var(name).ok()).ok_or(
        "There is no folder to keep the app's window in: set MOONGLASS_WINDOW_HOME to one, or HOME (LOCALAPPDATA on Windows).",
    )?;
    let folder = kept::app_folder(&home, &id);
    let mut remembered = kept::load(&folder);

    // One window an app: a probe is a check, and neither looks for one nor is one.
    let one = if asked.probe { None } else { Some(single::find(&id, kept::named_port(kept::ONE_FROM, &id))) };
    let one = match one {
        Some(single::Found::Focused) => {
            println!("The window of {id} was open already, and has been brought forward.");
            return Ok(ExitCode::SUCCESS);
        }
        Some(single::Found::Alone(why)) => {
            eprintln!("{why}");
            None
        }
        Some(single::Found::First(listener)) => Some(listener),
        None => None,
    };

    let url = match asked.source.clone() {
        Some(Source::Url(url)) => url,
        Some(Source::Dist(dir)) => {
            serve_folder(&dir, asked.port, &asked.reach, &id, &folder, &mut remembered)?
        }
        None => return Err("Say what the window shows: `--url` or `--dist`.".to_string()),
    };
    let app = origin(&url).ok_or_else(|| format!("`{url}` is not an address the window can open."))?;

    let pixels = match &asked.icon {
        Some(path) => std::fs::read(path)
            .map_err(|err| err.to_string())
            .and_then(|bytes| icon::read_png(&bytes))
            .map_err(|why| format!("The icon {} could not be used: {why}. Give a PNG.", path.display()))?,
        None => icon::drawn(128),
    };
    let window_icon = Icon::from_rgba(pixels.rgba, pixels.width, pixels.height).ok();

    // What the window calls itself to a Linux desktop, which finds a window's icon and groups its windows by it.
    #[cfg(target_os = "linux")]
    gtk::glib::set_prgname(Some(&format!("moonglass-{id}")));

    let event_loop = EventLoopBuilder::<Heard>::with_user_event().build();
    let mut framing = match (asked.frame, remembered.chrome) {
        (FrameAsked::System, _) | (FrameAsked::Auto, false) => Framing::System,
        (FrameAsked::Page, _) | (FrameAsked::Auto, true) => Framing::drawn_by_page(),
    };

    let mut kept_place = if asked.probe { None } else { placed::load(&folder) };
    let monitors: Vec<MonitorHandle> = event_loop.available_monitors().collect();
    let primary = event_loop.primary_monitor();
    let screens: Vec<Screen> = monitors.iter().map(|monitor| screen(monitor, primary.as_ref())).collect();
    let placing = placed::opening(kept_place.as_ref(), &screens);
    let title = asked.title.clone().unwrap_or_else(|| id.clone());
    let builder = WindowBuilder::new()
        .with_title(&title)
        .with_window_icon(window_icon)
        .with_inner_size(LogicalSize::new(f64::from(placing.width), f64::from(placing.height)))
        .with_min_inner_size(LogicalSize::new(f64::from(placed::MIN.0), f64::from(placed::MIN.1)))
        .with_maximized(placing.maximized && !asked.probe)
        .with_visible(!asked.probe)
        .with_decorations(framing != Framing::Page);
    let builder = match placing.at {
        // The desktop's units are pixels on Windows and points elsewhere.
        Some((x, y)) if cfg!(windows) => builder.with_position(PhysicalPosition::new(x, y)),
        Some((x, y)) => builder.with_position(LogicalPosition::new(f64::from(x), f64::from(y))),
        None => builder,
    };
    #[cfg(windows)]
    let builder = {
        use tao::platform::windows::WindowBuilderExtWindows;
        builder.with_undecorated_shadow(true)
    };
    #[cfg(target_os = "macos")]
    let builder = {
        use tao::platform::macos::WindowBuilderExtMacOS;
        let overlay = framing == Framing::Overlay;
        builder
            .with_titlebar_transparent(overlay)
            .with_fullsize_content_view(overlay)
            .with_title_hidden(overlay)
    };
    let window = builder.build(&event_loop).map_err(|err| format!("could not open a window: {err}"))?;

    // The web view's storage is the app's own, beside its window's place.
    let mut context = WebContext::new(Some(kept::webview_folder(&home, &id)));
    let to_loop = event_loop.create_proxy();
    let titled = event_loop.create_proxy();
    let loaded = event_loop.create_proxy();
    let probe = asked.probe;
    let word = told::new_word();
    let here = app.clone();
    let builder = WebViewBuilder::new_with_web_context(&mut context)
        .with_url(&url)
        .with_devtools(asked.devtools)
        .with_initialization_script(told::page_setup(framing, &id, &word))
        .with_initialization_script(told::PAGE_MANNERS)
        .with_initialization_script_for_main_only(told::FRAME_MANNERS, false)
        .with_ipc_handler(move |request| {
            // A page in a frame may reach this too: only what the app's own page says is heard.
            let Some(said) = told::said(request.body(), &word) else { return };
            if let Some(ask) = Ask::of(&said) {
                let _ = to_loop.send_event(Heard::Asked(ask));
            } else if let Some(to) = told::outside_of(&said) {
                if going(&here, to) == Going::Outside {
                    open_outside(to);
                }
            } else if let Some(found) = probe.then(|| moonglass_window::probe_of(&said)).flatten() {
                let _ = to_loop.send_event(Heard::Probed(found));
            }
        })
        .with_on_page_load_handler(move |event, _| {
            if matches!(event, wry::PageLoadEvent::Finished) {
                let _ = loaded.send_event(Heard::Loaded);
            }
        });
    // The page and every frame in it ask here, with nothing to say which: so this opens nothing outside. A person's press
    // on a link of the app's own page does (`page.js`), and nothing else.
    let here = app.clone();
    let builder = builder
        .with_navigation_handler(move |to| going(&here, &to) == Going::Here)
        .with_new_window_req_handler(|_, _| wry::NewWindowResponse::Deny);
    // A file saved goes to the system's folder for them, never over another, and the page says so.
    let names = Rc::new(RefCell::new(HashMap::new()));
    let (named, saved) = (names.clone(), event_loop.create_proxy());
    let builder = builder
        .with_download_started_handler(move |from, to| {
            let name = to.file_name().map(|name| name.to_string_lossy().into_owned());
            names.borrow_mut().insert(from, name.unwrap_or_default());
            true
        })
        .with_download_completed_handler(move |from, path, done| {
            let name = named.borrow_mut().remove(&from).filter(|name| !name.is_empty());
            let name = name.unwrap_or_else(|| "the file".to_string());
            let _ = saved.send_event(Heard::Saved { name, done, path });
        });
    let builder = if asked.title.is_none() {
        builder.with_document_title_changed_handler(move |title| {
            let _ = titled.send_event(Heard::Title(title));
        })
    } else {
        builder
    };
    // WKWebView keeps no folder of its own: the app's store is named by its id instead, never shared (0.47.1).
    #[cfg(target_os = "macos")]
    let builder = {
        use wry::WebViewBuilderExtDarwin;
        builder.with_data_store_identifier(kept::store_of(&id))
    };
    #[cfg(not(target_os = "linux"))]
    let webview = builder.build(&window);
    #[cfg(target_os = "linux")]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        match window.default_vbox() {
            Some(container) => builder.build_gtk(container),
            None => builder.build(&window),
        }
    };
    let webview = webview.map_err(|err| {
        format!(
            "this system's web view could not be started: {err}. The app is also at {url} in any browser."
        )
    })?;

    // No call to another machine from any page here: the web view's own switch, off as it comes and said so all the same.
    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::{SettingsExt, WebViewExt};
        use wry::WebViewExtUnix;
        if let Some(settings) = WebViewExt::settings(&webview.webview()) {
            settings.set_enable_webrtc(false);
        }
    }

    if let Some(listener) = one {
        let focus = event_loop.create_proxy();
        single::hear(listener, id.clone(), move || {
            let _ = focus.send_event(Heard::Focus);
        });
    }

    let started = Instant::now();
    let mut settling = placed::Settling::default();
    let mut told_state: Option<State> = None;
    let mut focused = true;
    // When a page that has not claimed the window's top gives it back to the system: a window opened without the
    // system's title bar, because its app drew its own last time, is never left with no bar at all.
    let mut claim_due: Option<Instant> = None;
    // Where a file the page saves goes: as asked, then as the page says the person chose.
    let mut save_to = asked.save;
    let placing = event_loop.create_proxy();
    event_loop.run(move |event, _, control_flow| {
        // Kept here, so that the web view's storage outlives the web view.
        let _ = &context;
        let mut tell = false;
        let mut wanted: Option<Framing> = None;
        match event {
            Event::NewEvents(StartCause::Init) => {}
            Event::UserEvent(Heard::Probed(found)) => {
                println!("{found}");
                *control_flow = ControlFlow::Exit;
                return;
            }
            Event::UserEvent(Heard::Loaded) => {
                if probe {
                    let _ = webview.evaluate_script(moonglass_window::PROBE_SCRIPT);
                }
                if asked.frame == FrameAsked::Auto && framing != Framing::System {
                    claim_due = Some(Instant::now() + CLAIM_PATIENCE);
                }
                told_state = None;
                tell = true;
            }
            Event::UserEvent(Heard::Title(title)) => {
                let title = title.trim();
                window.set_title(if title.is_empty() { &id } else { title });
            }
            Event::UserEvent(Heard::Saved { name, done, path }) => match path {
                Some(from) if done && save_to == Saving::Ask => {
                    ask_where(&window, name, from, placing.clone())
                }
                path => {
                    let folder = path.as_deref().map_or_else(|| "Downloads".to_string(), saving::folder_said);
                    let _ = webview.evaluate_script(&told::saved_script(&name, done, &folder, false));
                }
            },
            Event::UserEvent(Heard::Placed { name, from, to }) => {
                let (at, missed) = match to {
                    Some(to) => match saving::put(&from, &to) {
                        Ok(()) => (to, false),
                        Err(err) => {
                            eprintln!(
                                "moonglass-window: {} could not be moved to {}: {err}",
                                from.display(),
                                to.display()
                            );
                            (from, true)
                        }
                    },
                    None => (from, false),
                };
                let _ = webview.evaluate_script(&told::saved_script(
                    &name,
                    true,
                    &saving::folder_said(&at),
                    missed,
                ));
            }
            Event::UserEvent(Heard::Asked(Ask::Save(saving))) => save_to = saving,
            Event::UserEvent(Heard::Focus) => {
                window.set_minimized(false);
                window.set_visible(true);
                window.set_focus();
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. }
            | Event::UserEvent(Heard::Asked(Ask::Close)) => {
                if !probe {
                    keep(&window, &folder, &mut kept_place);
                }
                *control_flow = ControlFlow::Exit;
                return;
            }
            Event::WindowEvent { event: WindowEvent::Focused(now), .. } => {
                focused = now;
                tell = true;
            }
            // A drag is many moves: only where it ends is written.
            Event::WindowEvent {
                event:
                    WindowEvent::Moved(_) | WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. },
                ..
            } => {
                settling.stirred(Instant::now());
                tell = true;
            }
            // Each of these may be refused by the system (a tiling one will not be dragged), and then nothing
            // happens, which is right.
            Event::UserEvent(Heard::Asked(Ask::Drag)) => {
                let _ = window.drag_window();
            }
            Event::UserEvent(Heard::Asked(Ask::Resize(edge))) => {
                let _ = window.drag_resize_window(direction(edge));
            }
            Event::UserEvent(Heard::Asked(Ask::Minimize)) => window.set_minimized(true),
            Event::UserEvent(Heard::Asked(Ask::Maximize)) => {
                window.set_maximized(!window.is_maximized());
                tell = true;
            }
            Event::UserEvent(Heard::Asked(Ask::State)) => {
                told_state = None;
                tell = true;
            }
            Event::UserEvent(Heard::Asked(Ask::Chrome(drawn))) => {
                // The system's frame asked for is kept, whatever the page would draw.
                wanted = Some(if drawn && asked.frame != FrameAsked::System {
                    Framing::drawn_by_page()
                } else {
                    Framing::System
                });
                claim_due = None;
            }
            _ => {}
        }
        if claim_due.is_some_and(|due| Instant::now() >= due) {
            claim_due = None;
            wanted = Some(Framing::System);
        }
        if let Some(now) = wanted {
            if now != framing {
                framing = now;
                reframe(&window, framing);
                if asked.frame == FrameAsked::Auto && !probe {
                    remembered.chrome = framing != Framing::System;
                    if let Err(err) = kept::save(&folder, remembered) {
                        eprintln!("What the window remembers of {id} could not be kept: {err}");
                    }
                }
            }
            told_state = None;
            tell = true;
        }
        if tell {
            let state = State {
                framing,
                maximized: window.is_maximized(),
                fullscreen: window.fullscreen().is_some(),
                focused,
            };
            if told_state != Some(state) {
                let _ = webview.evaluate_script(&told::state_script(state));
                told_state = Some(state);
            }
        }
        if !probe && settling.settled(Instant::now()) {
            keep(&window, &folder, &mut kept_place);
        }
        let deadline = [probe.then_some(started + PROBE_PATIENCE), settling.deadline(), claim_due]
            .into_iter()
            .flatten()
            .min();
        if probe && Instant::now() >= started + PROBE_PATIENCE {
            println!("{}", serde_json::json!({ "probe": "the page never answered", "url": url }));
            *control_flow = ControlFlow::ExitWithCode(1);
            return;
        }
        *control_flow = deadline.map_or(ControlFlow::Wait, ControlFlow::WaitUntil);
    })
}

/// Serves a built app's folder on the loopback, on the port it had where that is free, and says where.
fn serve_folder(
    dir: &Path,
    asked_port: Option<u16>,
    reach: &[String],
    id: &str,
    folder: &Path,
    remembered: &mut kept::Remembered,
) -> Result<String, String> {
    let root: PathBuf = dir.canonicalize().map_err(|err| {
        format!(
            "The folder {} could not be opened ({err}): give a built app's folder, such as `--dist dist`.",
            dir.display()
        )
    })?;
    if !root.join("index.html").is_file() {
        return Err(format!(
            "The folder {} has no index.html: give the folder an app's build writes, such as `dist`.",
            root.display()
        ));
    }
    let ports = kept::ports(asked_port, remembered.port, id);
    let listener = served::bind(&ports).map_err(|err| {
        format!(
            "None of the ports {} could be had to serve the app on ({err}): give a free one with `--port`.",
            ports.iter().map(u16::to_string).collect::<Vec<_>>().join(", ")
        )
    })?;
    let port = listener.local_addr().map_err(|err| err.to_string())?.port();
    served::serve(listener, root, reach.to_vec());
    if remembered.port != Some(port) {
        remembered.port = Some(port);
        // Not kept is not an error: the app is served on another port next time, and its storage starts again.
        if let Err(err) = kept::save(folder, *remembered) {
            eprintln!("The port {id} is served on could not be kept: {err}");
        }
    }
    Ok(format!("http://127.0.0.1:{port}/"))
}

/// The window's top given to the page, or back to the system.
/// Asks the person where a file saved in Downloads goes, by the system's dialog, starting there with its name; the
/// answer comes back to the loop as [`Heard::Placed`]. Nothing waits: GTK's dialog runs in the window's own loop, and on
/// Windows and macOS the system's dialog runs as a program of its own, waited for elsewhere.
fn ask_where(window: &Window, name: String, from: PathBuf, answer: EventLoopProxy<Heard>) {
    #[cfg(target_os = "linux")]
    {
        use gtk::prelude::*;
        use tao::platform::unix::WindowExtUnix;
        let dialog = gtk::FileChooserNative::new(
            Some("Save as"),
            Some(window.gtk_window()),
            gtk::FileChooserAction::Save,
            Some("Save"),
            Some("Cancel"),
        );
        dialog.set_do_overwrite_confirmation(true);
        if let Some(folder) = from.parent() {
            dialog.set_current_folder(folder);
        }
        dialog.set_current_name(&name);
        // Held until it answers, then let go.
        let held = Rc::new(RefCell::new(Some(dialog.clone())));
        dialog.connect_response(move |dialog, response| {
            let to = if response == gtk::ResponseType::Accept { dialog.filename() } else { None };
            let _ = answer.send_event(Heard::Placed { name: name.clone(), from: from.clone(), to });
            held.borrow_mut().take();
        });
        dialog.show();
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = window;
        let folder = from.parent().map(Path::to_path_buf).unwrap_or_default();
        std::thread::spawn(move || {
            let to = saving::dialog_for(told::platform(), &name, &folder)
                .and_then(|dialog| saving::ask_by_program(&dialog));
            let _ = answer.send_event(Heard::Placed { name, from, to });
        });
    }
}

fn reframe(window: &Window, framing: Framing) {
    #[cfg(target_os = "macos")]
    {
        use tao::platform::macos::WindowExtMacOS;
        let overlay = framing == Framing::Overlay;
        window.set_titlebar_transparent(overlay);
        window.set_fullsize_content_view(overlay);
    }
    #[cfg(not(target_os = "macos"))]
    window.set_decorations(framing == Framing::System);
}

fn direction(edge: Edge) -> ResizeDirection {
    match edge {
        Edge::North => ResizeDirection::North,
        Edge::South => ResizeDirection::South,
        Edge::East => ResizeDirection::East,
        Edge::West => ResizeDirection::West,
        Edge::NorthEast => ResizeDirection::NorthEast,
        Edge::NorthWest => ResizeDirection::NorthWest,
        Edge::SouthEast => ResizeDirection::SouthEast,
        Edge::SouthWest => ResizeDirection::SouthWest,
    }
}

/// Writes what is to be kept of the window as it is now, where that is anything new. Not kept is not an error: the
/// window opens at its usual size next time, and it is said once for each change that was not.
fn keep(window: &Window, folder: &Path, kept: &mut Option<Kept>) {
    let primary = window.primary_monitor();
    let scale = window.scale_factor();
    let size = window.inner_size().to_logical::<f64>(scale);
    let seen = Seen {
        width: size.width.round() as u32,
        height: size.height.round() as u32,
        at: window.outer_position().ok().map(|at| (units(at.x, scale), units(at.y, scale))),
        maximized: window.is_maximized(),
        fullscreen: window.fullscreen().is_some(),
        minimized: window.is_minimized(),
        screen: window.current_monitor().map(|monitor| screen(&monitor, primary.as_ref())),
    };
    if let Some(now) = placed::keeping(kept.as_ref(), &seen) {
        if let Err(err) = placed::save(folder, &now) {
            eprintln!("The window's size and place could not be kept in {}: {err}", folder.display());
        }
        *kept = Some(now);
    }
}

/// A physical pixel at `scale` as the desktop's units: itself on Windows, which places windows by pixels; over the
/// scale on Linux and macOS, which place them by points.
fn units(pixels: i32, scale: f64) -> i32 {
    if cfg!(windows) { pixels } else { (f64::from(pixels) / scale).round() as i32 }
}

/// A screen as `placed` takes it. Its room for windows is all of it: `tao` does not say what the system's bars take,
/// and the window is made to fit inside the screen whole.
fn screen(monitor: &MonitorHandle, primary: Option<&MonitorHandle>) -> Screen {
    let scale = monitor.scale_factor();
    let (at, size) = (monitor.position(), monitor.size());
    let length = |pixels: u32| units(i32::try_from(pixels).unwrap_or(i32::MAX), scale).max(0) as u32;
    let area = Rect {
        x: units(at.x, scale),
        y: units(at.y, scale),
        width: length(size.width),
        height: length(size.height),
    };
    Screen {
        name: monitor.name(),
        area,
        work: area,
        scale: if cfg!(windows) { scale } else { 1.0 },
        primary: primary == Some(monitor),
    }
}
