# 0143: A message's files, and the viewer's plain look

## Status

accepted

## Date

2026-12-14

## Context

Gap 203 of Mythwright's client (`mythwright-client/docs/parity.md`): Mythwright's channels draw a picture in a message as
itself (at most 320 by 220 px, 242 by 162 for the client's) and any other file as a quiet chip 30 px tall at 12.5 px
(`.attached`, `.attached-picture`, `.attached-file`, style.css 677-690), and open a picture in a plain dialog 620 px
wide 12vh down with a line under it of its name, size, Add to project… and Save a copy of it (`.modal.wide`,
`.picture-opened`). moon glass's `Attachments` (0038) drew every file as a 42 px chip and its `Viewer` 1100 px wide at
50 px down with a head, buttons and a strip.

## Decision

- `Attachments look="message"`: a picture is a button holding the picture alone, at most 320 by 220; any other file a
  chip 30 px tall with the kit's paper clip, its name and its size at 12.5 px, the app's acts beside it as before (0122).
- `Viewer look="plain"`: a dialog `--mg-viewer-plain-width` (620 px) wide, `--mg-viewer-top` (12vh) down, the file 14 px
  in over a line of its name in bold, its size faint, the app's `acts` and Save a copy of it; no head or strip. The
  arrows still step along the others and Esc gives the keyboard back.
- `Attachments look="message"` opens its viewer plain, handing it the app's acts, so a picture's Add to project… is
  where Mythwright offers it.

## Reasons

- Mythwright's client is the reference for 0.6, which is to look no different (the owner's word for 0.6).
- A look of the parts that exist keeps one way of attaching and one viewer (0038), as 0122 did for the acts.

## Alternatives considered

- **The client draws its own pictures and dialog.** It would keep a stand-in where the kit has the parts, the road
  every other gap left.
- **Change the default chip and viewer.** The demo's composer, the Attachments view and every look but Mythwright's
  keep the larger chips and the viewer with its strip.

## Consequences

- Two looks to keep beside the defaults; the check `test/messagefiles.mjs` holds the measures in grid iron.

## Where it lives

`src/preact/attachments.tsx`, `src/preact/viewer.tsx`, `src/styles/viewer.css`, `demo/messagefiles.tsx`,
`test/messagefiles.mjs`.
