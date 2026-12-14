# 0110: Five parts drawn as Mythwright's, as options of the kit's

## Status

accepted

## Date

2026-12-14

## Context

The client's side-by-side check found five parts drawn to other measures than Mythwright's (its `docs/parity.md`, gaps
113 to 117): About's panels (14 by 16 px in, a 14 px title with its count beside it), the Extensions panel's lines of
two rows (46.7 px, a name at 13 px on 17.55 and 600 over quiet words, a dot or an Install button at the end), an
extension's page laid as a document that is not Markdown (a 720 px column, a 32 px title on 40, words 16 on 26.88), a
project's tile (99.6 px with three lines), and New project's rows with a switch (39 px). Each is close to a part the
kit has: `Panel`, `Outline`, `Prose`'s page look, `StatTile` and `SettingsLines`.

## Decision

- **Each is an option of the part it is close to**, its usual look kept: `Panel look="part"` with `count`; an
  `OutlineNode`'s `said` (a second row) and `dot`, and the `Outline`'s `endOf` for what stands at a line's end;
  `StatTile look="tile"` with `onOpen`; `SettingsLines look="rows"`.
- **A page laid as a document is `DocumentPage`**: `Prose`'s page look (its ground, column and type) round a head of a
  title and what the app puts beside it, over the app's own body.
- Their measures are written once, in `src/styles/aboutparts.css`, each named by its gap.

## Reasons

- The client swaps its stand-ins for the kit's parts with no new part to learn, and every other use stays as it was.
- A document's page shares the published page's look, so the two cannot drift apart.

## Alternatives considered

- **A part of its own for each.** Five near copies of parts the kit has, each to be kept in step with its original.
- **Changing the usual looks.** Every app on the kit would move; Mythwright's other panels, lines and tiles differ from
  these on purpose.

## Consequences

- What stands at an outline line's end takes its own presses; the line is neither opened nor carried by them.
- A tile keeps a line for its words, said or not, so tiles in a row stand as tall, as Mythwright's do.

## Where it lives

`src/preact/panel.tsx` (`Panel`, `DocumentPage`), `src/preact/outline.tsx`, `src/core/outline.ts`, `src/preact/stat.tsx`,
`src/preact/lines.tsx`, `src/styles/aboutparts.css`; `test/packages.mjs`; the demo's Packages.
