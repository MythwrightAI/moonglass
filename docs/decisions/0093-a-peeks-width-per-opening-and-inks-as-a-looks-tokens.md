# 0093: A peek's width per opening, and inks as a look's tokens

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's side peeks are 400 px wide but a table's Settings, which is 388 (95); `peek-width` is one width for every
peek. Mythwright's graph draws records in its agents' ink, which moon glass's looks did not name, so the new client's
graph fell back to a fixed colour that did not follow the look. `GraphCanvas` draws on a canvas, which cannot read a
CSS variable, so an app wanting the look's ink read it itself and did not follow a change of look. Mythwright's contract
form heads its groups of fields with a bold word and no box, where `FieldGroup` always drew a box (96). A peek opened by
its address alone had no way back, where Mythwright's always offers one up to its list (91), and `PageHead` kept its
buttons on the title's line however long the title, where Mythwright's go under it (89).

## Decision

- **An opening of a side peek may say its width**, held to `peek-width`'s bounds and at most 45% of its tab as the
  token is. The width is kept with the address in the peek's trail (`Peek.widths`), so Back comes to it at the width it
  was opened at; a step that says none is the token's.
- **A peek's first opening may say where Back goes** (`up`, gap 91): the first step of its trail, so a peek opened by
  its address alone has a way up to its list, as Mythwright's always does. It is the app's to say; a route's own `up`
  is not taken for it, so a peek that said nothing is as before.
- **A head's buttons may go under its title** (`PageHead`'s `wrap`, 89): at the line's start where a long title leaves
  them no room, as Mythwright's heads do; the usual keeps them on the title's line.
- **A look names a record's ink, `--mg-record`**, worn by every look: Mythwright's looks give their agents' ink, the
  kit's root its third chart colour for the rest.
- **A group of fields may have no box** (`FieldGroup`'s `look="heading"`, gap 96): its legend a heading over its
  fields, as Mythwright's contract form draws its groups, the usual box kept.
- **A group of the dock is clipped, never scrolled**, so nothing given the keyboard while partly outside it (a peek
  sliding in) can shift it.
- **A graph's kind may be inked by a look's token**: `colourOf` may answer `var(--name)`, with a fallback after a
  comma, which the graph reads from the page each frame it draws (`inkOf`, pure).

## Reasons

- The width belongs to what is shown, not to the peek: a step to another thing inside it is that thing's width.
- A graph whose inks are the look's follows a change of look as the rest of the page does, with no reading of the
  page by the app.

## Alternatives considered

- **A width per route.** A route does not know who opens it; the same place may be peeked at from two pages that want
  two widths.
- **An ink token named for agents.** The kit has no app's words; a record is a table's row, which any app has.
- **`colourOf` answering only colours, the app reading the look.** That is what the client did, and it did not follow
  the look.

## Consequences

- `segmented-height`, changed in the same version, is each option's height (84): its meaning changed, its id kept,
  since no app but Mythwright's client sets it and that client wants the option's height.
- A graph reads one computed style per kind per frame where an ink is a token; inks that are colours cost nothing new.

## Where it lives

- `src/core/peek.ts`, `src/preact/peek.tsx`, `src/preact/places.tsx` (`peekLink`, `peekWidthStyle`); `test/peek.test.ts`,
  `test/peek.mjs`.
- `src/preact/head.tsx`, `src/styles/head.css` (`wrap`); `test/heads.mjs`; `demo/inspections.tsx`.
- `src/styles/moonglass.css`, `src/styles/looks/mythwright.css` (`--mg-record`); `src/core/graph.ts` (`inkOf`),
  `src/preact/graph.tsx`; `test/graph.test.ts`, `test/atlas.mjs`; `demo/atlas.tsx`.
- `src/styles/tabs.css`, `src/core/tokens.ts` (`segmented-height`); `test/kit.mjs`.
- `src/preact/fields.tsx`, `src/styles/fields.css` (`FieldGroup`'s look); `test/requests.mjs`; `demo/requests.tsx`.
- `src/styles/moonglass.css` (`.mg-group`), `src/core/keyboard.ts` (`focusLater`'s `still`).
