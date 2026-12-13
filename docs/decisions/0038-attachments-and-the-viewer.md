# 0038: Attachments are chips that open one viewer, before and after they are sent

## Status

accepted

## Date

2026-12-13

## Context

The inventory's seventh step, second part (`docs/mythwright-inventory.md`, item 18). Mythwright's client previews a
file before it is sent (pictures, CSV as a table, text, PDF), shows attachments in a gallery and carousel (fit, 100%,
previous and next), plays video and audio, and shows upload progress. moon glass had the composer's chips and
thumbnails only.

## Decision

- **What a file is shown as is decided once** (`src/core/viewers.ts`, pure): its kind by type, or by name where the
  type says nothing (`viewKind`); a CSV read into rows, quotes and all (`csvRows`); a picture's fit, never above 100%,
  and zoom steps (`fitScale`, `zoomStep`); the carousel's keys (`carouselStep`); progress said (`uploadSaid`).
- **One viewer** (`Viewer`): over the page by presence. It shows one of several with its name, size and place among them,
  Previous and Next (the arrows, round the ends), a strip of the others, Save and ×. A picture is fitted, at 100% (1),
  zoomed (+ and −, 0 to fit) and panned by dragging. A video or a sound uses the browser's own player, a PDF the
  browser's own viewer with a way to save it where there is none. A CSV is a windowed table and text is shown as it
  is; anything else says it cannot be shown and offers Save. Esc closes, the keyboard going back where it was.
- **Chips** (`Attachments`): a thumbnail or the kind, the name and size, a bar of how far it has been sent
  (`progress`), and × where the app allows. A click opens the viewer among the others.
- **The composer's chips open the same viewer** before anything is sent.
- **The viewer is drawn on the page's body** (`OnBody`), wherever it is opened from: a panel's box may hold what is
  fixed inside it.

## Reasons

- The inventory and Mythwright's client; one viewer for every place a file is seen keeps its keys and looks one.
- The browser already plays media and shows PDFs; the kit adds the frame and the keys, not players of its own.

## Alternatives considered

- **A PDF and media player of the kit's own.** Large, and worse than the browser's; where a browser shows no PDF, Save
  is offered instead.
- **A viewer per kind of file.** The keys, the strip and the closing would be made again for each.

## Consequences

- An app gives items (a name, a type, a size, and an address or the bytes) and, while sending, their progress.
- `test/viewers.test.ts` holds the rules; `test/attached.mjs` checks the demo's Attachments, with the shot
  `attached-viewer`.

## Where it lives

- `src/core/viewers.ts`; `src/preact/viewer.tsx`, `src/preact/attachments.tsx`, `src/preact/onbody.tsx`, the chips in `src/preact/composer.tsx`;
  `src/styles/viewer.css`; `demo/attached.tsx`.
