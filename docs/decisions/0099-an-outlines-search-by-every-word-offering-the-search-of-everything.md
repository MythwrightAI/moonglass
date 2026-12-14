# 0099: An outline's search by every word, offering the search of everything

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's side panels narrow what they list to the lines that say every word typed, say "Nothing listed here says
“…”." where none does, and offer a line under the box, "Search everything for “…”", that hands the words to the search
of everything, as Enter and Ctrl+K in the box do (`views/panelseek.tsx`; gap 99). The kit's filter kept one run of
letters, said nothing where nothing was found, and offered nothing.

## Decision

- **A tree's filter finds a line by every word typed**, each anywhere in its name, in any order.
- **An outline's search says where nothing is found**, in Mythwright's words.
- **`head.search.offer`** puts the line offering the search of everything under the box; the app says what it opens,
  and `searchEverything(app, words)` opens the kit's own with the words written.

## Reasons

- Words in any order find what a person half remembers; one run of letters missed "line body" for Body line.
- The offer is the app's to answer, so an app with its own search hands the words there.

## Alternatives considered

- **Matching words across a line and the lines over it.** Mythwright matches a line by its own words; a branch is kept
  where a line under it is found, as before.

## Consequences

- A filter of one word finds what it found before; of several, what says each.

## Where it lives

`src/core/tree.ts`, `src/preact/outline.tsx`, `src/styles/outline.css`, `src/preact/search.tsx`; `test/outline.test.ts`,
`test/outlines.mjs`; the demo's Workspace.
