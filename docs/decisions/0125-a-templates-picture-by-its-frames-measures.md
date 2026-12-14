# 0125: A template's picture drawn by its frame's own measures, and a frame kept inside its window

## Status

accepted

## Date

2026-12-14

## Context

The templates' gallery draws each template as a picture of its layout (`thumbnailSvg`, 0017). Checked beside each
template's own page at the three widths the gallery shows (three cards a row, two and one), the pictures drew the
frame's bars and room by measures of their own: the bar a few pixels taller, every group 12 px from its neighbours where
the page has 8, and a part sized in pixels 8 px narrower than the page draws it. The cards of a row stood at the
heights of their words. And a template's own page at the gallery's narrower widths ran past the window: its parts
sized in pixels never gave way, and the video editor's page scrolled sideways at 420 px.

## Decision

- **The picture is drawn by the frame's own measures** at the frame it is drawn for (1440 by 900): the bar 48 px, the
  options' bar 36 px inset 8 with 8 under it, the tools' rail 56 px, the groups 8 px apart and from the frame's sides
  and foot, each split laid as the workbench lays it (an edge 8 px wide, a part sized in pixels that size). Each group
  is where the page draws it, to the pixel.
- **A part sized in pixels gives way where the window is narrower than the parts sized so** (`flexOf`: `0 1` in place
  of `0 0`), and the workbench may be narrower than what is in it (`min-width: 0`): a frame stays inside its window.
- **The gallery's cards of a row are as tall as each other.**

## Reasons

- A picture that says where each panel stands is only worth having if the page agrees with it.
- At every width a person opens a template at, the frame is theirs to see whole; a part cut off past the window cannot
  be reached at all.

## Alternatives considered

- **A picture drawn for the window the gallery is in.** The picture is of the template's layout, which its options and
  a kept layout change; the frame it is drawn for is said and held to.
- **A part's share capped at half its split.** It would change pages at widths where they fit today.

## Consequences

- At a phone's width a template's middle part may be narrow while its parts sized in pixels keep their room first.

## Where it lives

`src/core/templates.ts` (`thumbnailSvg`, `framedBoxes`), `src/preact/edge.tsx` (`flexOf`), `src/styles/moonglass.css`,
`src/templates/templates.css`; `test/gallery.mjs`, `test/templates.mjs` (the shot `templates-gallery`).
