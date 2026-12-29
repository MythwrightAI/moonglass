# 0218: A panel that stays is kept and moved, not made anew

## Status

proposed

## Date

2026-12-29

## Context

The dock draws its tree of splits and groups as elements in each other. A panel that opens beside another, in a group of
its own, puts a split where that group stood, and the group was made anew one level deeper: the keyboard, the caret, the
marked words, every scroll, what its views held and undo were gone, and a page in a frame was loaded again. The same
happened as a panel closed.

## Decision

- Each group drawn in the dock's tree has one element of its own, its `section.mg-group`, kept as long as the group is
  there. A portal draws into it, and the tree leaves its place empty for it. The page holds the same elements in each
  other as before.
- An element that goes to another place is moved out of the tree before it is drawn, and into its place once the tree
  is drawn (`src/preact/dockkept.tsx`), with `Element.moveBefore` where the browser has it.
- A group's element stands at its place before anything is drawn into it, so that a view's ref finds it on the page.
- What a move does not keep is put back by hand: the marked words and the scroll of a box of one's own, and without
  `moveBefore` the keyboard, the caret and every scroll, the scrolls at once after each move.
- Undo is not kept across a move, and nothing is done about it.

What a move keeps, tried in Chromium 149 (the headless shell the checks use) and in no other browser:

| | `moveBefore` | `insertBefore` |
|---|---|---|
| Keyboard | kept | lost, put back |
| Textarea: caret and marked stretch | kept | put back |
| Contenteditable: caret and marked stretch | lost, put back | lost, put back |
| Scroll of textarea, list and outer box | kept | lost, put back |
| Scroll of contenteditable | lost, put back | lost, put back |
| Undo of what was typed before the move | **lost** | **lost** |
| iframe | not loaded again | **loaded again** |
| WebGL canvas | kept | kept |
| Running animation | goes on | starts again |

Undo was lost too with the keyboard taken away first and given back, with the box read-only or hidden meanwhile, and
with only an element round the box moved. It goes on in a box that is only resized.

## Reasons

- The sheets of the dock (rims, edges, the narrow window, the room under the panels), Tab's way through the edges and an
  app's own rules go by how the elements stand in each other. Moving keeps all of that as it was.
- Before, a panel made anew kept no undo either, so nothing is given up for it (the card's answer, moonglass-407).

## Alternatives considered

- **A flat list of groups laid over the tree.** Nothing would ever move, so undo would go on. It needs every sheet of the
  dock written another way, Tab's way kept by hand, and it can break an app's own rules.
- **The box made to keep its own history.** The browser's undo cannot be put back by hand, and a history of the kit's own
  would have to be in every box of every app.

## Consequences

- A view in a panel that stays is not mounted again as the layout changes around it.
- A view dragged to another group, the views of a folded group and a part put away in a narrow window are made anew, as
  before.
- A box that saves as it is left hears a blur where the browser has no `moveBefore`, and has the keyboard back after.

## Where it lives

`src/preact/dockkept.tsx`, `src/preact/workbench.tsx`, `src/core/dockways.ts`; `test/dockways.test.ts`,
`test/dockkept.mjs`; [docs/parts.md](../parts.md); the note in `updates/0.428.0.json`.
