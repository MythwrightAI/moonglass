# 0021: Corners nearly square

## Status

accepted

## Date

2026-12-13

## Context

Looking at the image editor template's Layers panel (rounded rows, rounded thumbnails, a rounded outline round the
selected row), the owner said (2026-12-13): "general rule of thumb, let's try to avoid these curved borders; they're
overused in AI apps." The kit's corners were 6 to 14 px wherever a box was drawn, chips and badges were pills, and
each stylesheet wrote its own numbers, so an app could not square them all in one place.

## Decision

- **Four tokens, and no other radius**: `--mg-radius` (2 px) for panels, rows, fields, buttons, menus, tooltips,
  drawers, the dock's tabs, choice tiles, thumbnails, chips and the like; `--mg-radius-small` (1 px) for what is barely
  rounded at all; `--mg-radius-round` (50%) only for what is meant to be a circle (a radio's or a rail's dot, a
  slider's thumb, a switch's knob); `--mg-radius-pill` (999 px) only for a switch's track. Every `border-radius` in the
  kit, the templates, the demo and the starter is one of them, or 0; `test/corners.test.ts` holds it.
- **A selected row is a straight accent bar or a flat fill**, never a rounded outline; a row with a bar has square
  corners, so the bar is straight.
- Drawn corners follow: the templates' thumbnails and a chart's bars are near square.

## Reasons

- The owner's rule of thumb: soft, rounded boxes are what many generated apps look like, and moon glass's editors
  should look made on purpose; square corners read as crisp and tool-like.
- One set of tokens lets an app that wants another feel change it in one place, rather than in every stylesheet.

## Alternatives considered

- **Square everything, 0 px.** Two pixels keep a box from looking like a hard cut at high density, and are hardly seen.
- **Keep pills for chips and badges.** A pill is a rounded border of the same kind; a switch's track keeps one because
  it is the switch's shape.

## Consequences

- Every look and tier is squarer at once; an app that sets `--mg-radius` changes them all.
- A new stylesheet uses the tokens, or the check fails with the line.

## Where it lives

- The tokens in `src/styles/moonglass.css`; every stylesheet under `src/`, `demo/` and `starter/`; `rx` in
  `src/core/templates.ts` and `src/preact/charts.tsx`; `test/corners.test.ts`.
