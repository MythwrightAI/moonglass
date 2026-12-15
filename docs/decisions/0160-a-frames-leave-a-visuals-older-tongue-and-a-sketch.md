# 0160: A frame's leave, a visual's older tongue and library, no grip against the words, and a sketch

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client, built on the kit (mythwright-client, phase 28), found what it still drew itself or could not
draw as today's client does (gaps 290 to 293 and 295, moonglass-109 to 112 and 114): mockups and a project's running
page framed with forms and dialogs let; visuals made before the protocol speaking `{ visual: 'time' }`; a visual kept
as an attachment reaching the library served beside the client; no grip in a margin of 20 px; and a sketch of a visual
while it is written.

## Decision

- **`PageFrame may`**: what its page may do beyond its scripts, `forms`, `modals` and `popups`, made into its sandbox
  by `frameSandbox` in one order, any other word left out, never its own origin. Scripts alone where none is said.
- **`FramedPlayer` hears both tongues** (`simHeard`): the protocol, and the older `{ visual: 'time', at, playing }`
  read as a state along its timeline at one speed; it asks each page in the tongue it last spoke (`simAskAs`: play,
  pause, a seek and a restart as a seek to the start; nothing else is asked of the older one).
- **`FramedPlayer policy` and `may`** go to its `PageFrame`: the app names what a page's HTML may load (a library
  served beside it); none beyond the kit's by default.
- **`handleFit` gives nothing below the grip's room before the words**: the grip against the words (`tight`) is gone,
  as Mythwright draws none in a margin of 20 px.
- **`Sketch`**: what is written of a visual so far drawn in a frame that runs no script and loads nothing, or its
  plan's sentences as a skeleton of boxes (`sketchLines`), in a dashed edge 4 by 3; the app puts the visual in its
  place once made.

## Reasons

- Each is what today's client does, measured or read beside it, so the client on the kit can draw it with no frame
  or part of its own.
- A frame stays of no origin whatever it is let do: a form or a dialog reaches nothing of the page round it.

## Alternatives considered

- **`sandbox` as a string the app writes.** It could say `allow-same-origin`, which with scripts undoes the frame.
- **The older tongue left to the app.** Its host would be a second player beside the kit's, as it was until phase 28.
- **A sketch drawn from the plan alone.** What is written shows sooner what the visual is to be, as today's draws it.

## Consequences

- Gap 294 (a decide choice's width) waits on a measurement beside today's client; it is not here.

## Where it lives

`src/core/framed.ts` (`frameSandbox`), `src/core/simplayed.ts` (`simHeard`, `simAskAs`, `sketchLines`),
`src/core/writing.ts` (`handleFit`), `src/preact/frames.tsx`, `src/preact/played.tsx` (`Sketch`),
`src/styles/played.css`, `src/styles/writing.css`; the demo's Visuals (`demo/visuals.tsx`); `test/framed.test.ts`,
`test/simplayed.test.ts`, `test/writing.test.ts`, `test/visuals.mjs` with the shot `visual-sketch`.
