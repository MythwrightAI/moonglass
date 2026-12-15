//! The window's icon: an app's own PNG (`--icon`), read into the pixels a window is given, or else a mark drawn
//! here, so that a window with no icon of its app's still has one of its own.

/// An icon as a window takes it: four bytes a pixel (red, green, blue, how solid), a row at a time.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Pixels {
    pub rgba: Vec<u8>,
    pub width: u32,
    pub height: u32,
}

/// The largest side an icon may have: a window's icon is drawn small, and a big picture is a mistake.
pub const MAX_SIDE: u32 = 1024;

/// Reads a PNG's bytes into pixels.
pub fn read_png(bytes: &[u8]) -> Result<Pixels, String> {
    let mut decoder = png::Decoder::new(std::io::Cursor::new(bytes));
    decoder.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
    let mut reader =
        decoder.read_info().map_err(|err| format!("it is not a PNG that can be read ({err})"))?;
    // Its size is looked at before any room is made for it: a small file may say it is a very large picture.
    let (width, height) = (reader.info().width, reader.info().height);
    if width == 0 || height == 0 || width > MAX_SIDE || height > MAX_SIDE {
        return Err(format!("it is {width}×{height} pixels; an icon is at most {MAX_SIDE} each way"));
    }
    let size = reader.output_buffer_size().ok_or("it is too big to read")?;
    let mut buffer = vec![0; size];
    let info =
        reader.next_frame(&mut buffer).map_err(|err| format!("its pixels could not be read ({err})"))?;
    let shown = &buffer[..info.buffer_size()];
    let rgba: Vec<u8> = match info.color_type {
        png::ColorType::Rgba => shown.to_vec(),
        png::ColorType::Rgb => {
            shown.as_chunks::<3>().0.iter().flat_map(|[r, g, b]| [*r, *g, *b, 255]).collect()
        }
        png::ColorType::GrayscaleAlpha => {
            shown.as_chunks::<2>().0.iter().flat_map(|[grey, solid]| [*grey, *grey, *grey, *solid]).collect()
        }
        png::ColorType::Grayscale => shown.iter().flat_map(|&one| [one, one, one, 255]).collect(),
        png::ColorType::Indexed => return Err("its colours could not be read".to_string()),
    };
    Ok(Pixels { rgba, width: info.width, height: info.height })
}

/// The mark drawn where an app has no icon: a pale crescent moon on a dark square ground, `side` pixels each way.
/// Square corners, as every corner of moon glass's is.
pub fn drawn(side: u32) -> Pixels {
    let size = f64::from(side);
    let (ground, moon) = ([0x16, 0x1a, 0x22], [0xe8, 0xec, 0xf4]);
    let radius = size * 0.32;
    let (cx, cy) = (size * 0.5, size * 0.5);
    // The shadow that cuts the crescent: a disc of the same size, up and to the right.
    let (sx, sy) = (cx + radius * 0.45, cy - radius * 0.3);
    let mut rgba = Vec::with_capacity((side * side * 4) as usize);
    for y in 0..side {
        for x in 0..side {
            // Four samples a pixel, so its edge is smooth.
            let mut lit = 0.0;
            for (dx, dy) in [(0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)] {
                let (px, py) = (f64::from(x) + dx, f64::from(y) + dy);
                let inside = (px - cx).powi(2) + (py - cy).powi(2) <= radius * radius;
                let shaded = (px - sx).powi(2) + (py - sy).powi(2) <= radius * radius;
                if inside && !shaded {
                    lit += 0.25;
                }
            }
            for channel in 0..3 {
                let mixed = f64::from(ground[channel]) * (1.0 - lit) + f64::from(moon[channel]) * lit;
                rgba.push(mixed.round() as u8);
            }
            rgba.push(255);
        }
    }
    Pixels { rgba, width: side, height: side }
}
