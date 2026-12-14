# 0136: An emoji picker in groups

## Status

accepted

## Date

2026-12-14

## Context

The kit's emoji picker (0092) is one grid, the app's own emoji among the rest, 32 px cells under a 274 px box and a
hint at its foot. Mythwright's picker is 320 px wide and 10 px in, its cells sharing the row's width among eight (35.5
px), the factory's own emoji under Custom with Add emoji at its right ("None yet: add the first." where there are none),
the rest under Emoji, and how many are offered at its foot. The client's `docs/parity.md` lists it as gap 156.

## Decision

- **`EmojiPicker`'s `look="grouped"`**: drawn so, the app's own first under Custom, each group beginning its own row;
  **`onAdd`** puts Add emoji at Custom's head, the app adding one as it does.
- **`groupedStep`** in the core: the arrows in a grid of groups, ↓ and ↑ keeping their column across from one group into
  the next, ↑ from the first row leaving the grid for the box. Tested in `test/emoji.test.ts`.
- **`Reactions`' `pickerLook` and `onAddEmoji`** hand them to its picker.

## Reasons

- The picker's finding, recent and keys stay one; how it is laid out and what it offers to add are a look's and the
  app's.
- A grid with a head between groups breaks the arithmetic of one grid's arrows; the step that knows the groups is a pure
  function, so it is tested without a page.

## Alternatives considered

- **The icon picker's emoji shelf in its place.** It chooses a page's icon, with tints and shelves a reaction has no use
  for, and its own keys.
- **The groups as the kit's own picker.** Other apps' shots and checks would all change for a look one app asks.

## Consequences

- A picker with no look draws as before. Adding an emoji stays the app's: the kit only offers the button.

## Where it lives

`src/core/emoji.ts` (`groupedStep`), `src/preact/emoji.tsx`, `src/styles/emoji.css`; `test/emojigroups.mjs`; the demo's
Small parts.
