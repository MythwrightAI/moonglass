# 0148: A page to the window's edge, and an emoji added in the picker's place

## Status

accepted

## Date

2026-12-14

## Context

Gaps 227, 230 and 232 of Mythwright's client. Mythwright's main page has no border of its own: its side panel draws
one line at its right and the page runs to the window's top, right and foot. moon glass's dock draws a border round
every group, so the client's pages stood 1 px down and in, and 2 px shorter (the graph's canvas 56 against 55, a System
section's title one pixel lower, the side panel's lines 238 against 239). Mythwright's emoji picker turns into the form
for a new emoji and comes back with it found, its foot saying who added one and offering Remove; moon glass's `onAdd`
closed the picker. A menu was placed at a whole pixel where Mythwright's stands at the half pixel its CSS gives.

## Decision

- A token, `dock-rim` (1 by default): a group's border where it meets the window. At 0 only the line between two groups
  that meet with no edge is drawn, by the first, at its right or foot, and nothing is laid over it.
- `EmojiPicker`'s `adding` draws the app's form in its place; `back(name)` brings the emoji back with the new one typed
  and first. An own emoji says `by` and `mayRemove`, the app answering whether it may (moon glass holds no authority),
  and `onRemove` is told. `Reactions` and the composer's bar hand them on.
- `menuPlace` and `submenuPlace` no longer round: a menu stands where what it opens under puts it.

## Reasons

- Each is how Mythwright's client draws it, and the client is to look as it did.
- A token keeps the usual look (a panel boxed all round) for every other app, as the frame's other measures are (0083).

## Alternatives considered

- **A look's rule.** A look that drew no rim would take the client's frame with it everywhere it is worn; the frame's
  measures are tokens, not looks.
- **A form of the kit's for an emoji.** What an emoji is made from (a picture, a file, a name's rules) is the app's.

## Consequences

- With `dock-rim` 0 and `dock-edge` above 0 the groups are drawn with no line at all: the room between them separates.
- A menu may stand at a half pixel; its text is laid as the browser lays any box there.

## Where it lives

`src/core/tokens.ts`, `src/styles/moonglass.css`, `src/core/emoji.ts`, `src/preact/emoji.tsx`,
`src/preact/composerbar.tsx`, `src/styles/emoji.css`, `src/core/menu.ts`, `demo/smallparts.tsx`, `test/frame.mjs`,
`test/emojigroups.mjs`, `test/menu.test.ts`.
