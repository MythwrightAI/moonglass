# 0154: A page being written: the app's Comment, a page's line, the grip alone, sides as written

## Status

accepted

## Date

2026-12-14

## Context

Gaps 250, 252, 253 and 255 of Mythwright's client (its phase 26, M3, M5, M6 and M7; moonglass-91, 93, 94 and 95). A page
being written in Mythwright has the bar's own Comment, draws a page under it and "+ New page" under its words as it
draws them read, shows a block's grip alone where the margin has no room for `+`, and offers each side of a save that
met a change made elsewhere as the words were written. `CommentedProse` began a comment only by its own Comment or
Ctrl+Alt+M; a page's line and New page were drawn only inside `Prose`; `BlockHandle` drew both or nothing; and
`ChoiceCards` set a side's words in the sentence's type with its lines run together.

## Decision

- `CommentedProse onReady(begin)` hands the app, once, what begins a thread on the words chosen in the page, answering
  whether it did; `ownComment={false}` draws no Comment of its own beside words chosen.
- `PageLine` and `NewPage` are the parts Prose draws a page under it and "New page" with, for an editor's view to draw
  its own page nodes and its New page alike; the room over a page's line is the token `prose-page-line-top` (2 px).
- `BlockHandle room` is the room the app says the margin has: the `+` and the grip, the grip alone with its room before
  the words, the grip against them, or nothing (`handleFit`, as Mythwright's `write/handle.ts`).
- `ChoiceCards look="written"`: each card's words keep their lines and spaces in the type round them, under its name in
  small capitals, the one chosen ringed in the text's ink, as Mythwright's `.topic-choose-side`. Mythwright sets them in
  the box's own type (13 px on 1.45), not in mono as the proposal said; the kit follows what Mythwright draws.

## Reasons

- Each is how Mythwright draws a page being written, and the client is to look as it does.
- The app owns its editor: the kit gives it the parts and a handle, never the editor's state.

## Alternatives considered

- **A `begin` prop the kit watches (a counter).** A handle given once is plainer and answers whether one was begun.
- **`BlockHandle` measuring its own room.** The room depends on how the app's editor scrolls and pads, which only the
  app knows (Mythwright's reads its editor's scroller).

## Consequences

- An app hiding its Comment still has Ctrl+Alt+M, which the page hears.
- The `+` is out of Tab's order where it is not drawn.

## Where it lives

`src/preact/commentedprose.tsx`, `src/preact/prose.tsx`, `src/preact/blockhandle.tsx`, `src/preact/choices.tsx`,
`src/core/writing.ts`, `src/core/tokens.ts`; `src/styles/prose.css`, `writing.css`, `fields.css`; the demo's Writing
row, Spec with a bar and Narrow margin; `test/writing.test.ts`, `test/writingrow.mjs` (the shot `choose-written`) and
`test/pagewriting.mjs` (the shot `grip-alone`).
