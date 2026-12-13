# 0058: A side peek for each tab: one thing more at its right, with a trail of its own

## Status

accepted

## Date

2026-12-13

## Context

The inventory of Mythwright's client (`docs/mythwright-inventory.md`, row 15) names the drawer that belongs to a tab:
one thing at a time at the right, with its own back trail. moon glass had drawers (decision 0011), which come in over
the whole page from an edge and belong to the app, not to a tab. A person looking at a list and wanting to see one of
its things without leaving the list had to go to the thing, in place or in a tab, and come back.

## Decision

- Each tab may have a side peek: one place shown at its right, beside what the tab shows. The tab's view narrows
  beside it, and the address and the tab's walk stay where they were.
- `app.peeks` keeps one for each tab, with a trail of its own (the last 20 steps). A place linked inside the peek is a
  step of that trail. Back and Forward (Alt and the arrows while the keyboard is in it) go along it.
- What it shows is drawn as its tab would draw it, a route's `make` or its view's body, with the place hooks reading
  the peek's address.
- It is not modal: the tab beside it goes on being used. Esc shuts it and Ctrl+Enter opens what it shows as a tab,
  commands of a `peek` context. It comes and goes by presence, and is shut with its tab.

## Reasons

- A peek answers "what is this one?" without losing the list, its scroll or its chosen line.
- Its own trail keeps the tab's walk for going somewhere. Back in the peek never takes the tab away from the list.
- Keeping one for each tab, rather than one for the app, matches how a person works: each tab is a task, and a peek
  is part of it.

## Alternatives considered

- **An app drawer (0011) at the right.** It covers the page and belongs to no tab; switching tabs would show the same
  thing beside another list.
- **Opening the thing in a split of the dock.** A split is a lasting layout change, and its view is a tab of its own
  with its own address, not a look aside.
- **The peek's steps as steps of the tab's walk.** Back would then go through every peeked thing before leaving the
  list, and the address would change for a look aside.

## Consequences

- `ViewFrame` draws a tab's peek beside its view. `ViewBody` is its own module so the peek draws bodies as tabs do.
- `placeLink` inside a peek walks the peek. A link that should leave it uses `how: 'tab'`.
- The peek's width is one CSS variable, `--mg-peek-width`.

## Where it lives

- `src/core/peek.ts`, `src/core/app.ts` (`peeks`, the `peek` context and its commands); `src/preact/peek.tsx`,
  `src/preact/places.tsx` (`peekLink`, `InPlace`, `ViewFrame`), `src/preact/viewbody.tsx`, `src/styles/peek.css`;
  `test/peek.test.ts`, `test/peek.mjs`; `demo/places.tsx`.
