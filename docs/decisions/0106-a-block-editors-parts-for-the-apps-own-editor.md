# 0106: A block editor's parts, for the app's own editor

## Status

accepted

## Date

2026-12-14

## Context

Writing pages is the client's road step 9 (its `docs/parity.md`, *Road to 0.6*), waiting on a block editor with live
editing (inventory 26, the largest). Mythwright's page editor is ProseMirror with layers of its own (`write/` in its
client, about 9,000 lines), and its live editing sends ProseMirror's steps to the daemon, the one authority: a kit editor
that is not ProseMirror would have to speak those steps to the same daemon. Whether the kit takes an editor engine (as
three is an optional module, 0004) is the owner's to say, and no outside editor library is taken without their word.
What the client draws of the editor (the `/` menu, the bar over chosen words, a block's handle, the carets of others)
are parts the kit can draw for any engine.

## Decision

- **The editor stays the app's for now; the kit draws what is seen at the caret.** `BlockMenu` is the `/` menu and
  `FormatBar` the bar over chosen words, each told where the caret or the words are and telling the app what was taken.
  While open, their keys are heard on the window before the editor's, so any engine keeps the caret and needs no rule
  for them.
- **What they decide is pure** (`core/writing.ts`): Mythwright's ten blocks and how typed words find them, whether a line
  asks for the menu, where a menu at the caret stands (under the line, over it, or on the roomier side held to it), and
  where the bar stands (over the words' first line, under their last where the top is too near).
- **`BlockHandle`** is a block's `+` and grip at the left of the block pointed at (or the caret's), the `+` adding a
  block under it, the grip carried with a line where it lands, pressed for the app's menu, Alt and an arrow on it to move
  a place; **`LiveCarets`** draws each other writer's caret with a flag naming them and their chosen words tinted. Both
  lie over the page in the editor's positioned box, placed by the boxes the app measures (`boxWithin`).
- **The bar is reached by the keys**: Alt+F10 into it, ← → Home End along it, Esc back to the words, Esc on the words
  puts it away.
- **Whether the kit holds the editor itself** (a ProseMirror module the app supplies, as three) waits on the owner's word.

## Reasons

- The client moves its editor's visuals onto the kit now, without the engine question holding them.
- An engine the kit does not own stays swappable; the menus and bar are the same for each.

## Alternatives considered

- **A kit editor written from nothing.** It would have to speak ProseMirror's steps to Mythwright's daemon for live
  editing, a second engine to keep in step with the first.
- **ProseMirror taken into the kit now.** An outside editor library, which waits on the owner's word.

## Consequences

- Live editing's protocol (the steps, the versions, the daemon as authority) stays the app's engine's.
- The client's editor keeps its own engine and draws these parts in place of its own.

## Where it lives

`src/core/writing.ts`, `src/preact/writing.tsx`, `src/preact/blockhandle.tsx`, `src/styles/writing.css`; `test/writing.test.ts`, `test/writer.mjs`;
the demo's Writer.
