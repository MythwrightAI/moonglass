//! The window's icon.

use moonglass_window::icon::{drawn, read_png};

/// A PNG written with the same crate that reads it.
fn png_of(width: u32, height: u32, colour: png::ColorType, pixels: &[u8]) -> Vec<u8> {
    let mut bytes = Vec::new();
    let mut encoder = png::Encoder::new(&mut bytes, width, height);
    encoder.set_color(colour);
    encoder.set_depth(png::BitDepth::Eight);
    encoder.write_header().unwrap().write_image_data(pixels).unwrap();
    bytes
}

#[test]
fn an_apps_png_is_read_into_four_bytes_a_pixel() {
    let rgba = read_png(&png_of(2, 1, png::ColorType::Rgba, &[1, 2, 3, 4, 5, 6, 7, 8])).unwrap();
    assert_eq!((rgba.width, rgba.height, rgba.rgba), (2, 1, vec![1, 2, 3, 4, 5, 6, 7, 8]));
    let rgb = read_png(&png_of(1, 1, png::ColorType::Rgb, &[9, 8, 7])).unwrap();
    assert_eq!(rgb.rgba, [9, 8, 7, 255], "solid where it says nothing of how solid");
    let grey = read_png(&png_of(2, 1, png::ColorType::GrayscaleAlpha, &[10, 20, 30, 40])).unwrap();
    assert_eq!(grey.rgba, [10, 10, 10, 20, 30, 30, 30, 40]);
}

#[test]
fn what_is_not_a_png_or_too_big_is_refused_in_words() {
    assert!(read_png(b"GIF89a").unwrap_err().contains("not a PNG"));
    let big = png_of(1025, 1, png::ColorType::Grayscale, &[0; 1025]);
    assert!(read_png(&big).unwrap_err().contains("at most 1024"));
}

#[test]
fn the_mark_is_a_pale_moon_on_a_dark_square_ground() {
    let mark = drawn(64);
    assert_eq!(mark.rgba.len(), 64 * 64 * 4);
    let pixel = |x: usize, y: usize| &mark.rgba[(y * 64 + x) * 4..(y * 64 + x) * 4 + 4];
    assert_eq!(pixel(0, 0), [0x16, 0x1a, 0x22, 255], "the corner is the ground's, square");
    assert_eq!(pixel(63, 63)[3], 255);
    // Left of the middle is the lit crescent; up and right of it the shadow that cuts it.
    assert!(pixel(16, 32)[0] > 0xc0, "{:?}", pixel(16, 32));
    assert_eq!(pixel(40, 26), [0x16, 0x1a, 0x22, 255], "{:?}", pixel(40, 26));
}
