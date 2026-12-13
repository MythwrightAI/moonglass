# 0027: Menus and toasts are the kit's, and a native title is the kit's tooltip

## Status

accepted

## Date

2026-12-13

## Context

The inventory of what Mythwright's client needs from moon glass (`docs/mythwright-inventory.md`, agreed by the owner
on 2026-12-13: "moonglass should essentially handle 99% of the visual layer") puts three small shared parts first,
since every later surface uses them: a context menu, toasts, and a tooltip that also takes the client's native
`title`s (its rule is that tooltips come from `title`, drawn by the client; moon glass's came from `data-tip` alone).

## Decision

- **Menus are registered** (`app.menus`, `src/core/menu.ts`): a menu by name, its items for what it was opened on;
  anything that says `data-menu` (and `data-menu-context`) opens it by a right-click at the pointer, Shift+F10 or the
  menu key beside it, or a long press. One at a time, on the page's body by presence, kept inside the window; the
  keyboard throughout (↑ ↓ Home End, letters, → and ← for submenus, Enter, Esc and Tab), the item it is on filled;
  submenus open as the pointer rests and stay open while it heads there. An item names a command (its name and key
  shown) or runs its own. Every dock's tab has a menu (`mg.tab`): close it, close the others, move it to another group.
- **Toasts are the app's** (`app.toasts`, `src/core/toast.ts`): a word in the bottom-right corner, one action at most
  (Undo), 3.5 s (7 s for an error or one with an action), held while the pointer or the keyboard is on the stack, four
  at most; `role="status"`. `app.toasts.wait(words)` dims the page with a word while it waits for its server.
- **A native `title` is moved to `data-tip`** as the pointer or the keyboard comes, so the kit's tooltip draws it and
  the browser's never shows; an element with no name of its own keeps the words as its `aria-label`. `tooltip()` stays
  the way to name a thing.
- `Workbench` draws the menu open and the toasts.

## Reasons

- The inventory's order: the smallest parts with the most use first, before the board, the table views and the frame.
- One menu, one toast stack and one tooltip for the page keep one look, one set of keys and one set of dismissals.

## Alternatives considered

- **The browser's own context menu.** It cannot carry an app's commands, and is drawn differently everywhere.
- **Leaving `title` alone.** The browser's tooltip would show beside the kit's, slower and in another look.

## Consequences

- Mythwright's client can keep its `title`s; ArgoFab and moon glass keep `tooltip()`.
- `test/menu.test.ts` and `test/toast.test.ts` hold the rules; `test/menus.mjs` checks them in the demo, with shots.

## Where it lives

- `src/core/menu.ts`, `src/core/toast.ts`, the tab menu in `src/core/app.ts`; `src/preact/menu.tsx`, `toast.tsx`,
  `adopt` in `tooltip.tsx`; `src/styles/menu.css`; the demo's Undo toast, `server.wait` and its About section.
