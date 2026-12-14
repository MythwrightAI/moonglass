# 0156: A page played in a frame, a frame from an address, and what stands while a thing is made

## Status

accepted

## Date

2026-12-14

## Context

Gap 254 of Mythwright's client (its phase 26, M9 to M11; moonglass-97, 98 and 99). Mythwright's Visual loads a page from
an address it was handed into a frame, plays its simulation by the messages of `docs/working/visuals.md` with a
transport bar under it, and shows a dashed box while the visual is made, solid where it failed, with Stop at its
right. moon glass had the page's side of that protocol (`bridgeSim`), a `PageFrame` that took
HTML alone (0149) and nothing for what stands while a thing is made; the client wrote its own host (`playedModel`), its
own frame from an address and its own box.

## Decision

- `PageFrame src`: a frame of no origin loaded from an address, keyed by it, so a new address draws a new frame and the
  same one keeps it; its content policy is the server's to send. `frameRef` and `onLoad` hand the frame to what plays it.
- The host's side of the protocol is pure in `src/core/simplayed.ts`: `simHello`, `simAsk`, `simStateHeard` (each field
  checked) and `playedModel`, a `TransportModel` whose controls ask the page and whose state is what it said last.
- `FramedPlayer` says hello as its frame loads, hears the state from that frame alone, and draws `TransportBar` and
  `FullButton` under it once the page has answered; in full screen the bar goes with the frame. The word is the app's.
- `Standing`: words in the dim ink inside a dashed edge in the strong line, solid and in the text's ink with
  `tone="failed"`, the app's act at its right, `stages` as a row of steps, and `since` as how long so far by a clock the
  part keeps, drawn again once a second on the second.

## Reasons

- Each is how Mythwright's Visual draws it, and the host's side belongs beside the page's side the kit already has.
- The kit fetches nothing and holds no authority: the address is the app's, and the frame still has no origin.
- A transport model over messages lets the kit's own `TransportBar` draw it unchanged.

## Alternatives considered

- **The host side as a part of the app's.** Every app embedding a page played by `bridgeSim` would write it again.
- **`since` counted by the app.** The app would draw the part every second for a clock; the part keeps it.

## Consequences

- A page played in a frame is heard only from that frame's window, in the app's word; anything else is not heard.
- The bar appears only once the page has said how it stands, so a page that never answers shows no controls.

## Where it lives

`src/core/simplayed.ts`, `src/preact/played.tsx`, `src/preact/frames.tsx`, `src/styles/played.css`; the demo's Played
page and `demo/framedsim.html` (served at an address of its own); `test/simplayed.test.ts` and `test/played.mjs` with
the shot `standing`.
