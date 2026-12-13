# 0075: A compact page head, and a thing's views and tools as icons

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client must look no different from today's as it moves onto moon glass (the owner's bar for 0.6). Its
table, board and channel pages have a head unlike `PageHead`'s big one (decision 0069): the title at 20 px and 650
with no rule under it, where it is as a path above it, what is said (a count) beside the title on its baseline, and at
its right quiet words then icon buttons (gap 35). Under the head, a table's views are tabs with their layout's icon,
and its filter, sort and search are icons with New as the primary button at the right (gap 36); a board's head has the
same (gap 23). `TableViews` drew a search box, `+ Filter`, `+ Colour` and a layout's choice, and a board had no head.

## Decision

- **`PageHead` takes `look="compact"`**, with `where` (a path above it, each step but the last a link the app gives)
  and `quiet` (words before the buttons that give way first); `said` stands beside a compact title. `big` stays the
  usual, its pixels unchanged.
- **`IconButton`**: a square button drawn as an icon (the app's drawing or a kit glyph), named by its tip, pressed or
  counted, opening a registered menu where it names one, with words beside its drawing where a head says them (Follow).
- **`ViewTabs`, `ViewTools` and `FindWords`** are the row of a thing's views and the row of its tools, shared by a
  table's views and a board's head: tabs with their icons and a + (a press or a menu), icons at the left and the main
  action at the right, and a search opened by its magnifier as words with no box.
- **`TableViews` takes `bar="icons"`**: drawn with those parts; + adds a view of a layout chosen from its menu, Sort is
  a menu of the fields each way, a view's layout and its colours are lines of its tab's menu, and New is the app's
  (`onNew`). `words` stays the usual.
- Each `TableViews` registers its menus under names of its own, so two drawn at once never answer for each other.
- The page head moves to `src/preact/head.tsx`; the kit's glyphs gain each layout's mark and a head's and a view's
  tools.

## Reasons

- One head for a table's, a board's and a channel's page, as the client has, rather than each app's own markup.
- Parts shared by a table's views and a board keep the two heads the same to the pixel.
- Options beside the usual keep every app and shot that does not ask unchanged.

## Alternatives considered

- **A head of the client's own over moon glass's body.** The client would keep markup that moon glass exists to hold.
- **Changing `PageHead` and `TableViews` outright.** ArgoFab's and the demo's pages would move with nobody asking.
- **The views inside the head (a slot).** The views are `TableViews`' own; a slot would split its state across two
  parts. Under a compact head its tabs stand as near the title as a head's second line would.

## Consequences

- An app that wants the client's head says `look="compact"` and draws its own buttons with `IconButton`.
- The search's words take the keyboard as they are drawn, so a key typed at once is not lost.

## Where it lives

- `src/preact/head.tsx`, `src/styles/head.css`, `src/preact/views.tsx` (`bar`), `src/preact/glyphs.tsx`;
  `test/heads.mjs` (the shot `head-compact`); `demo/inspections.tsx` (Alt+Shift+I), `demo/board.tsx` (the Lanes).
