# 0189: What holds a canvas that draws has a plain ring, not the glow

## Status

accepted

## Date

2026-12-16

## Context

Keyboard focus is a glow ([0162](0162-keyboard-focus-a-glow-that-glides-with-the-mark.md)): a faint edge and a 10 px blur.
A blurred shadow beside a canvas that draws every frame is drawn again with each frame. In the software browser the
checks run in, strokes on the image editor's canvas with the keyboard on it came late, and a screenshot after them waited.

Measured on a quiet machine, 2026-12-16. Strokes on an image editor's canvas (five runs of four strokes: brush, eraser,
smudge, a brush at Fit), and 300 frames of the demo's viewport (three runs), each with the keyboard on the canvas:

| | a stroke's frames, p95 | late frames a stroke | a shot after the strokes | the viewport, a shot after |
| --- | --- | --- | --- | --- |
| the glow | 46 to 63 ms | 3 to 11 | 30 to 31 s | 21 to 25 s |
| no focus drawn | 19 to 20 ms | 0 | 0.2 s | 3.7 to 4.0 s |
| the plain ring | | | | 5.1 s |

On a real graphics card the glow made no difference.

## Decision

- **What holds a canvas that draws** (a canvas, or anything with one inside it) **has a plain 2 px ring in the accent with
  the keyboard on it, inside its box, and no glow**, whatever the part says of its own focus.
- **A canvas that is a picture, drawn once, says `data-still`**, and what holds it keeps the glow.
- In forced colours the ring is the system's highlight, as everywhere.

## Reasons

- The figures above: the glow cost a drawing surface its frames for as long as the keyboard stayed on it.
- A ring is drawn once and costs nothing as the canvas draws under it; inside the box, it is not clipped by the panel.
- Everywhere else the glow holds, as 0162 says.

## Alternatives considered

- **No focus drawn on a canvas.** Focus would be lost there, which 0162 never allows.
- **The glow only on a real graphics card.** The kit cannot tell which it has, and a look should not change by machine.
- **A glow with no blur** (the 1 px edge alone). Too faint to say where the keyboard is on a busy picture.

## Consequences

- Shots with the keyboard on a drawing surface show a ring in place of the glow.
- An app that puts a picture in a canvas marks it `data-still` to keep the glow round what holds it.

## Where it lives

`src/styles/focus.css` (the rule after `:focus-visible`, moved there from `moonglass.css` with the rest of focus), `data-still` on the image template's thumbnails and histogram;
`test/focusglow.mjs`.
