# 0118: A tools panel's row of tabs, and an outline's groups as Mythwright's Docs

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's panel beside a channel (`views/context.tsx`) is a row of tabs: » that folds it away, a Thread or the
reader's own tab each with a × (and Delete), Docs, Channel and Board that always stay, and + to add one, 14 px under the
panel's top and 10 px in, the tabs as tall as the row and turned along with the wheel. Its Docs (`views/channeldocs.tsx`)
head each group with a boxed fold 26 px tall, the name in 11 px capitals with its count after it and Add a document at
its right, and draw a document as its name over where it is, 38.5 px in all. The kit's `ViewTabs` had no ×, no start
and no tools panel's measures; `Outline`'s `section` heads were lines of the panel with the count at the right and no
act of the app's, and its two-row line (gap 114) was 46.7 px with a strong name. The client's `docs/parity.md` lists
these as gaps 125, 126 and 127, and its heavy run on 0.96 failed five readings on 125 and 126.

## Decision

- **`ViewTabs` takes `look="tools"`, `start` and `onDrop`**: a tab whose item says `drop` has a 16 px × drawn on the tab
  shown and one pointed at (always under a finger) and Delete on it; the row turns along with the wheel; `tools` draws
  the panel's row, the one pointed at told by its words alone. Each tab says `data-tab`.
- **`Outline` takes `sections="group"`**: a section's line is a group's head, a fold pressed anywhere (or Enter) but on
  what `endOf` gives at its right, its name and count as Mythwright's; groups 10 px apart and lines 4; a leaf keeps no
  room for a fold. **`two="plain"`**: a two-row line as the Docs draw it. **`mg-button small`**: a 26 px quiet button.

## Reasons

- Each is an option of a part the client already uses, so the Docs and the tools panel move onto the kit without a
  part of their own; the defaults keep every look drawn before.
- The tab row's ×, start and wheel are what any panel of tabs wants; the tools look is only its measures.

## Alternatives considered

- **A `ToolsPanel` part holding the tabs and their bodies.** What each tab shows, which may be taken away and what +
  offers are the app's; a part would only pass them through.
- **Groups as an outline of their own per section.** The keys would stop at each group's edge, where one tree walks
  them all.

## Consequences

- A group folds only where the app keeps the open branches with `onExpanded`, or gives none.
- The × is a `span` in the tab, as Mythwright's, so the tab stays one stop of the keys; Delete is its key.

## Where it lives

`src/preact/head.tsx`, `src/styles/head.css`, `src/preact/outline.tsx`, `src/styles/outlinegroups.css`;
`test/tools.mjs`; the demo's Tools.
