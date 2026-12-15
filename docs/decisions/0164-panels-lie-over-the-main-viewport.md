# 0164: Panels lie over the main viewport

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on an ArgoFab prototype whose roof, drawn in the middle, rescaled as a quote panel below it was
resized: "I think by default (can be set otherwise) the main viewport shouldn't scale when resizing surrounding panels.
the panels should just resize like they're a layer above the viewport." (moonglass-121.) Until now the dock (0003) gave
every group, the main viewport's among them, a part of the room, so a panel moved resized the viewport, and a viewport
that fits its picture to its size refitted.

## Decision

- **An app names its main viewport** by the view's id, `Workbench`'s `main`. How its panels lie against it is
  `viewport`: `over` (the default) or `beside` (as before). Where `Workbench` is not told, the layout token `viewport`
  says, `over` unless changed. A dock that names no main is as it was.
- **Over**: while the main view shows in its group, that group's body is laid over the whole dock, under the other
  groups, which stand over it on the panel's ground at the tier's look (glass at full, solid below). The group keeps its
  strip and draws no rim or ground. The layout is unchanged: the split tree, its sizes and what is saved are the same.
- **Nothing moves the viewport**: resizing, folding, opening or closing a panel leaves the body's size as it was, so
  its scale and the point at its middle stay. Only the window's size changes it.
- **The room no panel covers** is written on the body, `data-room` and `--mg-room-*`, measured as the group or the dock
  changes size. **The room it was first fitted into** is kept beside it, `data-room-kept` and `--mg-kept-*`, taken again
  only when the whole dock changes size. `roomOf` and `keptOf` (`src/nav`) read them in a surface's own pixels; the pure
  sums are `src/core/room.ts` (`underlay`, `keptRoom`, `fitInRoom`, `intoRoom`).
- **Fit (0), F and a zoom by the keys** go by the room: a `ZoomArea`, the graph and the image editor fit into it and zoom
  about its middle; a three surface sees the scene as it would in the kept room, centred there.
- **A viewport's own head, transport or status line** stands in the room (`.mg-in-room`), following it; what it draws
  that is not zoomed (a monitor's picture, a stage) stands in the kept room (`.mg-in-kept`), so it stays put.
- **The templates follow it**: the image editor's canvas, the video editor's monitor and the simulation's stage are each
  template's `main`, the panels over them unless the option `viewport` says `beside`. The spreadsheet and the content
  editor name none: a grid of cells and a page are read, and a panel over them would hide what is read.

## Reasons

- The owner's words: a panel is a layer above the viewport, and moving it is no reason for the picture to move.
- What editors of images, video and scenes do: the canvas stays put while palettes and panels move over it.
- Laid by measured boxes over an unchanged split tree, so layouts kept, the edges' keys and the fold keep working.

## Alternatives considered

- **A dock of its own for floating panels.** Panels would lose the split tree's sizing, folds, drop zones and saved
  layouts; the tree already says where each panel stands.
- **Keeping the viewport in its part and refitting less.** The viewport's size would still change, and every surface
  would need its own rule for what stays; the owner asked for it not to change at all.
- **The main group named in the layout.** A layout kept from before would lose it; a view's id survives a layout moved.

## Consequences

- Over, groups stand at `z-index: 1` and the parts holding the main group let it out (`overflow: visible`).
- A viewport that fits its picture to its own box, unaware of the room, centres it in the whole dock under the panels.
- A thing under a panel is brought into the room by `intoRoom`; a surface calls it where it chooses something.
- With `beside`, everything is as before 0164.

## Where it lives

`src/core/room.ts`, `src/nav/room.ts`, `src/preact/workbench.tsx` (`useUnderlay`), `src/styles/under.css`, the
`viewport` token in `src/core/tokens.ts`, `src/nav/zoomarea.ts`, `src/preact/graph.tsx`, `src/three/surface.ts`, the
templates' `main` and the `viewport` option (`src/core/templates.ts`, `src/templates/`), `docs/templates.md`;
`test/room.test.ts` and `test/viewport.mjs` with the shot `viewport-over`.
