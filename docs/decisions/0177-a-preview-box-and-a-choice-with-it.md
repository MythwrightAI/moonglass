# 0177: A preview box, and a choice with a live preview beside it

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, on ArgoFab's question with a preview: does moon glass own that preview frame? If not, it should,
since others setting up such applications will want an agent's preview box like it (moonglass-142). ArgoFab drew the whole
itself round the kit's palette bar: the box, how a framed page is measured and scaled, what is previewed as the pointer
goes along the choices, and what is said when a page cannot be loaded. What it settled there, with the owner, is kept.

## Decision

- **Two parts.** `PreviewBox` is the box alone, an agent's preview in any app: a page or a picture whole, a title and a
  version, a bar of tools with the page's colours first, being made, none, could not be shown, and larger by a press.
  `PreviewChoice` is a choice with that box beside it. Neither knows of agents: the app hands over pages and hears the
  choice.
- **A page is in a frame of no origin** and, given as `html`, has the kit's policy ahead of it (0149), so it fetches
  nothing. One given by its address is its server's to hold.
- **A page says how large it is** (`bridgeSize`, or `sizeScript` written into one that cannot bundle it), with the room it
  was laid out in, as it loads, as its room changes and a moment after what it holds changes. The host lays it out larger,
  in the box's own shape while its words may flow, then at the size it says, and scales it whole into the box. After five
  tries it is taken at its word. A page that loads and never says its size is the browser's error page: it is asked for
  once more, then said so with Try again.
- **Each page is loaded once and kept**, hidden until it has loaded, so none flashes white and none begins again.
- **What is previewed is the choice last looked at**: by the pointer once it has rested there, by the keys at once. A
  choice crossed on the way to the preview is not looked at. Before any, the last chosen; else the question's page; else
  the first choice's, which is not chosen by it. The one previewed and those chosen are marked each in a way of its own.
- **Seen large it is the same element** in the browser's top layer, with its choices at hand, since a frame moved in the
  page loads again.

## Reasons

- What ArgoFab learned by its faults (a page that draws late, one laid out in the window's height, a loop between a page's
  height and its frame's) any app would learn again.
- The rules are pure (`src/core/preview.ts`), so a page that grows for ever is a test and not a surprise.

## Alternatives considered

- **`PageFrame` made to scale.** It is as tall as its page says, for a page among words; this one is as large as its box.
- **The preview following the pointer at once.** Going to the preview crosses other choices, and each would replace it.
- **A large view as a dialog of its own.** The page would load again and lose where it was.

## Consequences

- An app loading a page from its address must have the kit's line in it, or it is taken for one that failed.
- ArgoFab drops its own box, bar and fitting as it moves to these.

## Where it lives

`src/core/preview.ts`, `src/preact/preview.tsx`, `src/styles/preview.css`, the demo's Previews (`demo/previews.tsx`);
`test/preview.test.ts` and `test/preview.mjs` with the shot `preview-choice`.
