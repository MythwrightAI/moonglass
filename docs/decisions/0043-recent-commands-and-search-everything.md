# 0043: The palette puts commands used lately first, and one box searches everything the app registers

## Status

accepted

## Date

2026-12-13

## Context

The inventory's eighth step, third part (`docs/mythwright-inventory.md`, item 11). Mythwright's client offers the
commands used lately first in its palette, and has a box that searches everything, with filters typed among the
words. The search itself is the app's; the kit gives the box, the reading of what is typed, and the way through what
is found.

## Decision

- **The palette** (`paletteOrder`, `used`): with nothing typed, the commands run from it lately come first under
  Recently used, then Every command; with words typed, the better fit first and, of equal fits, the one used more
  lately. The app may keep the list (`recent`, `onRecent`).
- **Searchers are registered** (`app.searches`): each a name, the filters it takes (a key, a name, the values it takes
  or a date) and `find`, which is given what was typed, read, and answers with things found (a title, a line about
  them, and how to open them), at once or later.
- **What is typed is read** (`readSearch`): words, "phrases" in double quotes, and `key:value` filters a searcher
  takes, a value of two words typed with a dash; a date as `2026-12-01` or `today`. A filter that cannot be is said in
  a sentence and left out. An unknown key is a word.
- **`SearchEverything`** (Ctrl+Shift+F, "Search everything"): the box, the filters read shown as chips, keys and values
  offered as they are typed (`filterOffers`, taken with Tab), what is found grouped by searcher, the arrows through it,
  Enter to open, Esc to close. A later answer to words since changed is let go.

## Reasons

- The inventory and Mythwright's client; filters typed among the words keep the keyboard on the box.
- The search belongs to the app, which knows its things; the kit reads and shows.

## Alternatives considered

- **Filters as pickers beside the box.** Slower by the keyboard; offered as they are typed, they are both.
- **One index the kit keeps.** It would hold the app's data twice; a searcher asks the app's own.

## Consequences

- An app registers a searcher for each kind of thing it has. The demo searches its orders and parts.
- `test/finding.test.ts` holds the rules; `test/search.mjs` checks the palette and the search, with the shot
  `search-found`.

## Where it lives

- `src/core/finding.ts`; `app.searches` in `src/core/app.ts`; `src/preact/palette.tsx`, `src/preact/search.tsx`;
  `src/styles/search.css`; the searchers in `demo/main.tsx`.
