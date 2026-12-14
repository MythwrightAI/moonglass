# 0129: The workspace switcher at a side panel's foot, and a menu's own width

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's side panel ends in a foot holding the workspace it is of: one button as wide as its room, 36 px tall, the
workspace's name at 14 px and 600 beside a 22 px tile on the raised grey, its menu 256 px wide (`foot.css`,
`views/chosen.tsx`). The kit's `WorkspaceSwitcher` (0069) is a page head's: 32 px, the name at 13 px, a 24 px tile in
the workspace's colour, its menu the kit's least of 180 px. Mythwright's menus each have a width of their own (a
column's 320, a channel's people 280, a head's 252). The client's `docs/parity.md` lists the foot as gap 179.

## Decision

- **`look="foot"`** on `WorkspaceSwitcher`, with Mythwright's measures.
- **`width`** on a registered menu (`MenuSpec`): the menu is drawn that many pixels wide, within the window.

## Reasons

- The switcher's menu, keys and tile are the same; only the measures differ, so a look of the part.
- A menu's width belongs with the menu the app registers, not with each element that opens it.

## Alternatives considered

- **A `data-menu-width` on what opens it.** Two openers of one menu could disagree.
- **Tokens on the switcher.** The tile's ground and the button filling its room are not sizes.

## Consequences

- A menu with a width keeps it whatever its lines say; a line too long gives way with an ellipsis.

## Where it lives

`src/preact/avatar.tsx`, `src/styles/avatar.css`, `src/core/menu.ts`, `src/preact/menu.tsx`; `test/switcherfoot.mjs`;
the demo's Side inbox (`demo/inboxside.tsx`).
