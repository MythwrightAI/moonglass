# 0078: The search placed in a page, a boxed panel, a status badge and tags in tones

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's start page draws the search of everything in the page, not as a dialog: a box 40 px tall at 15 px, and
under it what is found, each with its kind, its title, where it is and its words with what was asked marked (gap 27).
Under the search stand boxed panels (a head, then lines each a badge, a bold title over what it says and a button; gap
28), and its badges are a word with a dot on a soft ground in a tone (gap 29). Its kinds and labels are tags in one of
nine tones, chosen or worked out from the tag's name (gap 51). moon glass had the search only as a dialog, `Pill` with
one look, and neither a boxed panel nor a badge; the client drew its own meanwhile.

## Decision

- **`SearchInPage`**: the same searchers (`app.searches`, decision 0043) asked from a box on the page; what is found
  listed under it as words are typed, with how many (`foundCount`), each its `kind` as a badge with no dot, its title,
  its `where` and its words with what was asked marked (`markedFound`). ↑ ↓, Enter, Tab for a filter, Esc to empty.
  The dialog and it share one hook that asks the searchers.
- **`Found` takes `kind` and `where`**, said where the search is placed in a page; the dialog draws as before.
- **`Panel` and `PanelLine`**: a boxed panel with a head (a title and what stands at its right) over lines divided by
  rules; a line a badge, a title in bold over what it says, and an action at the right.
- **`Badge`**: a word on a soft ground in a tone (`good`, `warn`, `error`, `neutral`), with its dot or none; its corners
  square as the rest unless a look says `badge-shape: pill`.
- **`Pill tag`**: a tag in one of nine tones, the app's (0 to 8) or its name's (`tagTone`, a stable hash), each look's
  tones made of its own colours; Mythwright's looks say an info and a card colour for them.

## Reasons

- The client's start page, its settings and its agents' pages are made of these; each app drawing its own would drift.
- One hook behind both searches keeps what is asked, offered and found the same, wherever the box is.
- A tone worked out from a name colours a tag the same in every session without the app keeping a colour for it.

## Alternatives considered

- **The dialog opened in place.** A dialog takes the page's keyboard and its scrim; a box in a page is a part of it.
- **A badge as a `Pill` look.** A pill is a figure in a box; a badge says a state, with a dot and a tone.
- **Tones by the avatar's colour hash.** Mythwright's tags go by their own; a tag would change colour as the client moved.

## Consequences

- An app gives a found thing's `kind` and `where` for them to be said; without them the line is its title and words.
- A tag's name decides its tone; renaming a tag may change its colour, as in Mythwright.

## Where it lives

- `src/preact/search.tsx` (`SearchInPage`), `src/core/finding.ts` (`markedFound`, `foundCount`, `Found`),
  `src/preact/panel.tsx`, `src/styles/panel.css`, `src/core/tone.ts`, `src/preact/shell.tsx` (`Pill`),
  `src/styles/parts.css`, `src/styles/looks/mythwright.css`, `src/core/tokens.ts` (`badge-shape`);
  `test/finding.test.ts`, `test/tone.test.ts`, `test/start.mjs` (the shot `start-page`); `demo/start.tsx`.
