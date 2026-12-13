//! The engines experiment's native contestant (docs/engines.md): moon glass's bubbles front screen drawn by GPUI, with
//! no web engine. Forty soft translucent circles drift behind a centred heading and a rounded field, moved by the time
//! between frames and drawn at the display's rate (a frame is asked for after each one). It measures itself, as the
//! page-side probe measures a web view: when the process began, when its first frame was drawn, and the gaps between
//! frames over `--seconds` after a second's warm-up, written as one JSON object to `--out`. It then stays open until
//! it is ended from outside, so the launcher can read its memory while it animates.
//!
//!   engines-gpui --out C:\path\gpui.json --seconds 8 [--tag run-id]

use std::cell::RefCell;
use std::rc::Rc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use gpui::{
    App, Bounds, Context, Corners, Hsla, Pixels, SharedString, TitlebarOptions, Window, WindowBounds, WindowOptions,
    canvas, div, fill, hsla, point, prelude::*, px, size,
};
use gpui_platform::application;

const BUBBLES: usize = 40;
const WARM_UP: Duration = Duration::from_secs(1);

fn epoch_ms() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs_f64() * 1000.0).unwrap_or(0.0)
}

/// What the program was asked.
struct Asked {
    out: Option<String>,
    seconds: f64,
    tag: String,
}

fn asked() -> Asked {
    let mut out = Asked { out: None, seconds: 8.0, tag: String::new() };
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--out" => out.out = args.next(),
            "--seconds" => out.seconds = args.next().and_then(|s| s.parse().ok()).unwrap_or(8.0),
            "--tag" => out.tag = args.next().unwrap_or_default(),
            _ => {}
        }
    }
    out
}

/// A small deterministic generator, so every run draws the same bubbles.
struct Seeded(u64);

impl Seeded {
    fn next(&mut self) -> f32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % 1_000_000) as f32 / 1_000_000.0
    }
}

struct Bubble {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    radius: f32,
    hue: f32,
}

/// What is measured, shared with the frame callbacks.
struct Measured {
    began_epoch: f64,
    began: Instant,
    first_frame_epoch: Option<f64>,
    last_frame: Option<Instant>,
    gaps: Vec<f64>,
    written: bool,
}

struct Screen {
    bubbles: Vec<Bubble>,
    last: Option<Instant>,
    measured: Rc<RefCell<Measured>>,
    asked: Rc<Asked>,
    heading: SharedString,
}

impl Screen {
    fn new(measured: Rc<RefCell<Measured>>, asked: Rc<Asked>) -> Self {
        let mut seeded = Seeded(0x9e37_79b9_7f4a_7c15);
        let bubbles = (0..BUBBLES)
            .map(|_| Bubble {
                x: seeded.next() * 1360.0,
                y: seeded.next() * 860.0,
                vx: (seeded.next() - 0.5) * 40.0,
                vy: (seeded.next() - 0.5) * 40.0,
                radius: 18.0 + seeded.next() * 70.0,
                hue: 0.5 + seeded.next() * 0.25,
            })
            .collect();
        Screen { bubbles, last: None, measured, asked, heading: "What shall we make?".into() }
    }

    /// Moves every bubble by the time since the last frame, turning back at the window's edges.
    fn step(&mut self, width: f32, height: f32) {
        let now = Instant::now();
        let dt = self.last.map_or(1.0 / 60.0, |last| (now - last).as_secs_f32().min(0.1));
        self.last = Some(now);
        for one in &mut self.bubbles {
            one.x += one.vx * dt;
            one.y += one.vy * dt;
            if one.x < -one.radius || one.x > width + one.radius {
                one.vx = -one.vx;
            }
            if one.y < -one.radius || one.y > height + one.radius {
                one.vy = -one.vy;
            }
        }
    }

    /// A frame was drawn: its gap kept once the warm-up is over, and the measures written once there are enough.
    fn drawn(measured: &Rc<RefCell<Measured>>, asked: &Asked) {
        let mut m = measured.borrow_mut();
        let now = Instant::now();
        if m.first_frame_epoch.is_none() {
            m.first_frame_epoch = Some(epoch_ms());
        }
        if let Some(last) = m.last_frame
            && now - m.began > WARM_UP
        {
            m.gaps.push((now - last).as_secs_f64() * 1000.0);
        }
        m.last_frame = Some(now);
        let measured_for: f64 = m.gaps.iter().sum::<f64>() / 1000.0;
        if !m.written && measured_for >= asked.seconds {
            m.written = true;
            write(&m, asked);
        }
    }
}

fn quantile(sorted: &[f64], q: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    sorted[((q * (sorted.len() - 1) as f64).floor() as usize).min(sorted.len() - 1)]
}

fn write(m: &Measured, asked: &Asked) {
    let mut sorted = m.gaps.clone();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let total: f64 = sorted.iter().sum();
    let round = |n: f64| (n * 100.0).round() / 100.0;
    let first = m.first_frame_epoch.unwrap_or(0.0);
    let json = format!(
        concat!(
            "{{\"tag\":\"{}\",\"began_epoch\":{:.1},\"first_frame_epoch\":{:.1},\"began_to_first_frame_ms\":{:.1},",
            "\"frames\":{},\"seconds\":{},\"fps\":{},\"median\":{},\"p95\":{},\"p99\":{},\"worst\":{},\"over33\":{},",
            "\"bubbles\":{}}}\n"
        ),
        asked.tag,
        m.began_epoch,
        first,
        first - m.began_epoch,
        sorted.len() + 1,
        round(total / 1000.0),
        round(sorted.len() as f64 / (total / 1000.0)),
        round(quantile(&sorted, 0.5)),
        round(quantile(&sorted, 0.95)),
        round(quantile(&sorted, 0.99)),
        round(sorted.last().copied().unwrap_or(0.0)),
        sorted.iter().filter(|g| **g > 33.4).count(),
        BUBBLES,
    );
    match &asked.out {
        Some(path) => {
            if let Err(err) = std::fs::write(path, json) {
                eprintln!("The measures could not be written to {path}: {err}");
            }
        }
        None => print!("{json}"),
    }
}

/// A circle as a quad whose corners are its radius.
fn disc(cx: f32, cy: f32, r: f32, colour: Hsla) -> gpui::PaintQuad {
    let bounds = Bounds { origin: point(px(cx - r), px(cy - r)), size: size(px(r * 2.0), px(r * 2.0)) };
    fill(bounds, colour).corner_radii(Corners::all(px(r)))
}

impl Render for Screen {
    fn render(&mut self, window: &mut Window, _cx: &mut Context<Self>) -> impl IntoElement {
        let viewport = window.viewport_size();
        let (width, height) = (f32::from(viewport.width), f32::from(viewport.height));
        self.step(width, height);
        // The bubbles as this frame has them: a soft edge made of three discs, faintest outside, and a rim.
        let discs: Vec<(f32, f32, f32, f32)> = self.bubbles.iter().map(|b| (b.x, b.y, b.radius, b.hue)).collect();
        let measured = self.measured.clone();
        let asked = self.asked.clone();
        window.on_next_frame(move |_, _| Screen::drawn(&measured, &asked));
        window.request_animation_frame();
        div()
            .size_full()
            .bg(hsla(0.62, 0.35, 0.09, 1.0))
            .child(
                canvas(
                    |_, _, _| {},
                    move |_bounds: Bounds<Pixels>, _, window, _| {
                        for (x, y, r, hue) in discs {
                            window.paint_quad(disc(x, y, r * 1.08, hsla(hue, 0.7, 0.7, 0.05)));
                            window.paint_quad(disc(x, y, r, hsla(hue, 0.7, 0.65, 0.10)));
                            window.paint_quad(
                                disc(x, y, r * 0.86, hsla(hue, 0.6, 0.6, 0.12))
                                    .border_widths(px(1.0))
                                    .border_color(hsla(hue, 0.8, 0.85, 0.35)),
                            );
                        }
                    },
                )
                .absolute()
                .size_full(),
            )
            .child(
                div()
                    .absolute()
                    .size_full()
                    .flex()
                    .flex_col()
                    .items_center()
                    .justify_center()
                    .gap_6()
                    .child(div().text_3xl().text_color(hsla(0.0, 0.0, 0.96, 1.0)).child(self.heading.clone()))
                    .child(
                        div()
                            .w(px(560.0))
                            .h(px(52.0))
                            .px_4()
                            .flex()
                            .items_center()
                            .rounded(px(14.0))
                            .bg(hsla(0.62, 0.3, 0.2, 0.55))
                            .border_1()
                            .border_color(hsla(0.55, 0.5, 0.8, 0.35))
                            .text_color(hsla(0.0, 0.0, 0.75, 1.0))
                            .child("Describe it"),
                    ),
            )
    }
}

fn main() {
    let began_epoch = epoch_ms();
    let began = Instant::now();
    let asked = Rc::new(asked());
    let measured = Rc::new(RefCell::new(Measured {
        began_epoch,
        began,
        first_frame_epoch: None,
        last_frame: None,
        gaps: Vec::new(),
        written: false,
    }));
    application().run(move |cx: &mut App| {
        let bounds = Bounds::centered(None, size(px(1360.0), px(860.0)), cx);
        let options = WindowOptions {
            titlebar: Some(TitlebarOptions { title: Some("Bubbles · GPUI".into()), ..Default::default() }),
            focus: true,
            window_bounds: Some(WindowBounds::Windowed(bounds)),
            ..Default::default()
        };
        let (measured, asked) = (measured.clone(), asked.clone());
        cx.open_window(options, move |_, cx| cx.new(|_| Screen::new(measured, asked))).detach_and_log_err(cx);
        cx.activate(true);
    });
}
