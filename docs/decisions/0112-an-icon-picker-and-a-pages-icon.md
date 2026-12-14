# 0112: An icon picker and a page's icon over its title

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's client chooses a page's icon, and a table column's, in one panel (its `icons.css`, `iconpicker`,
`pageicons.css`): a box that finds by every word typed, a grid of 32 px cells 2 px apart (40 px under a finger) between
it and a foot that names the one marked, and for a page two tabs, Emoji and Icons, with a row of 18 px round swatches
on Icons that the icon is drawn in. A page's icon then stands in a 64 px square over its title, Add icon in its place
where it has none. The client's `docs/parity.md` lists it as gap 112; the kit had an `EmojiPicker` for reactions and
no icon picker.

## Decision

- **`IconPicker` is a part of its own**, drawn on the page's body as a popover under what opened it: the app gives its
  icons as names with the words each is found by, and how one is drawn (`drawIcon`; the kit's glyphs by default). With
  `emoji` it has the two tabs, Remove at their end, the app's own emoji under Custom at 22 px before the kit's, and the
  tints on Icons.
- **What is chosen is said as the field keeps it**, a string: an icon's name with its tint after a colon
  (`book:blue`), an emoji, or an app's own as `:name:`; none takes the choice away. The core reads it back
  (`pageIconOf`), and `IconFace` draws it at any size.
- **The tints are the kit's nine tag tones by name** (`ICON_TINTS`), the text's colour first; an app may give others,
  each drawn in the tone of its place.
- **`PageIconHead` is a page's icon over its title**: a 64 px square holding the icon at 52, a button that opens the
  picker where the app lets it be changed, else Add icon, shown as the head or the title under it is pointed at.
- The measures are Mythwright's, written once in `src/styles/iconpick.css`; corners square but the swatches, which
  are round.

## Reasons

- An icon set is the app's (Mythwright's is large and its own), so the kit finds and draws by what it is given and
  keeps none.
- The field's own spelling as the answer lets the client hand it to its server unchanged.
- One panel for a column and a page, as Mythwright's, so the two cannot drift apart.

## Alternatives considered

- **Widening `EmojiPicker`.** Its keys go from its box into the grid and its foot is a hint: Mythwright's reaction
  picker and its icon picker differ in both, and the reactions' checks hold the first.
- **The picker as content the app places.** Every app would place and dismiss it alike; the kit's `Popover` already
  does it under the kit's presence.

## Consequences

- A page's title is the app's: `PageIconHead` stands over whatever the app draws under it.
- Many icons are drawn 240 at a time, more as the end of them is scrolled to or the mark passes them.

## Where it lives

`src/core/iconpick.ts`, `src/preact/iconpick.tsx`, `src/styles/iconpick.css`; `test/iconpick.test.ts`,
`test/icons.mjs`; the demo's Icons.
