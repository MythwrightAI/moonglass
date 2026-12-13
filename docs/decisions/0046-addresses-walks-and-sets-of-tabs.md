# 0046: Every view has an address; a tab walks back and forth in place, is shown again as it was left, and asks before unsaved changes go

## Status

accepted

## Date

2026-12-13

## Context

The inventory's ninth step, second part (`docs/mythwright-inventory.md`, item 14). Mythwright's client gives every
thing an address (`/channels/<id>`, `/shop/pipelines#Build%20times`), shows things in place in a browser with Back
and Forward and in tabs in its desktop window, keeps a set of tabs (or a last place) for each workspace, shows a
thing left as it was left (what it read, its scroll, its drawer: `returned.ts`, `KEPT_BEHIND`), shows what a table's
lines open in the table's place under a path back (`sametab.tsx`), and asks before unsaved changes are let go of
(`leaving`: Stay, Discard them, Save and go; Back asks nothing; the page asks before it unloads). moon glass had the
dock: groups, splits and tabs of views by id, with no address and no history.

## Decision

- **Addresses, pure** (`src/core/address.ts`): an address is a path, a query and, after `#`, how the thing is shown;
  routes are patterns (`/dealers/:dealer`, `*rest`) read the most particular first (`routeOf`), filled again
  (`fillPath`) with their values written safely. A thing is its address without the `#` (`thingOf`).
- **Routes are registered** (`app.places.routes`): a route names a view registered as any is (`view`), or makes a view
  for each address of it (`make`), whose tab is the address; `up` names the place above it. A view with no route has
  the address `/<id>`. A view made for an address gets no `view.open` command: it is reached by its address.
- **A tab walks** (`Walk`): going somewhere *here* puts the place in the tab's place (`swap` in the dock) as a step of
  its walk, dropping what was ahead; Back and Forward (Alt and ← →, and the browser's own) go along it; how a thing is
  shown (its `#`) changed in place is no step. A place opened from outside a tab is a tab of its own in `tabs` (an
  editor, a desktop window), and goes in the place of the one showing where places go in `in-place` (a web page, one
  thing at a time); a link pressed with Ctrl or ⌘ or the middle button opens apart, as any link does (`opensApart`).
- **The browser's history is a door** the binding gives (`hearAddress`): each step is an entry (`pushState`), a tab
  chosen by its own press says its address in place (`replaceState`), a step of the browser's is heard as a step of
  the walk of the tab that walked last, an address read at the start or typed is shown, and the page asks before it
  unloads with anything unsaved. The address is kept after the bar's `#` (any server serves it) or as the path.
- **A place is shown again as it was left** while its tab is open or it is among the twenty left last (`parked`): its
  scroll (the view, the place's body and anything marked `data-kept`), what its parts keep (`useKept`: an open panel,
  a draft, a choice), and, for the places made by routes, the shared selection.
- **A breadcrumb in the tab** where a place is under another (`up`) or was opened from one (`?from=`, `openedFrom`):
  each crumb goes there in the same tab; Alt and ↑ goes up.
- **Unsaved changes ask first** (`useUnsaved`): going on in place or closing the tab asks (Stay, Discard them, Save and
  go, a refused save said under the question); Back and Forward, another tab and another workspace ask nothing,
  since what was left is kept with its draft.
- **Each workspace has its own set of tabs** (`app.places.workspaces`, `setsTo`): coming to another keeps the dock and
  every tab's walk as the one left's, and shows the other's or its start; Alt+Shift+W goes round them, and each is in
  the palette. `saved()` and `restore()` are what an app keeps across a reload.

## Reasons

- Mythwright's rules, which are sound: the browser's tabs are the tabs on the web; Back never asks, since nothing is
  lost by it; a thing comes back as it was left, for a bounded number of things; a thing opened from a list is
  shown in its place with the way back above it.
- A walk per tab is how a browser's tab behaves, and lets a desktop window's tabs have Back and Forward too.
- The door keeps the core free of the page, so every rule is tested without a browser.

## Alternatives considered

- **One history for the whole app.** In tabs, Back would go to whatever tab was shown before; a person expects the
  tab in front of them to go back.
- **Keeping every view drawn while it is away.** Views shown in a tab stay drawn while hidden already; a place gone on
  from is made anew, and what it keeps is a few names of plain values, not a tree held in memory.
- **A router of a library's.** None is depended on, and none knows the dock, the selection or a tab's walk.

## Consequences

- An app registers its routes and workspaces, calls `hearAddress` once, and keeps `app.places.saved()` if it likes;
  a part keeps what it would lose with `useKept`, and says it is unsaved with `useUnsaved`.
- Closing a tab goes through `app.closeTab` (the tab strip, its menu, `tabs.close`), so it asks where it must.
- `test/places.test.ts` holds the rules; `test/places.mjs` checks the demo's dealers, with the shots `places-order`
  and `places-leaving`.

## Where it lives

- `src/core/address.ts`, `src/core/places.ts`, `swap` in `src/core/dock.ts`, `closeTab` and `places` in
  `src/core/app.ts`; `src/preact/places.tsx`, `ViewFrame` in `src/preact/workbench.tsx`; `src/styles/places.css`;
  `demo/places.tsx`.
