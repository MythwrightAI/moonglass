# 0157: A framed page's palette, said by the page and changed by the host

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on a question in ArgoFab showing a prototype: a bar above the preview with the colours it
uses, an editor on one pressed and the preview following as the colour moves, and room for more tools there. The same
day he agreed the protocol belongs in the kit (moonglass-102): ArgoFab, Mythwright's design pages and site previews all
frame pages of no origin (0149, 0156), which the host cannot read or change, and must not.

## Decision

- **A page says its palette in its head**, in one line: `<meta name="palette" content="background: --bg; accent:
  --accent">`, each colour a name and the CSS variables on `:root` that hold it. A page that says none has no palette.
  `KIT_PALETTE` is the kit's own tokens as that line, and an editor template exported as one file says it.
- **The protocol is messages in the host's word** (its id, given as data, as `bridgeSim`'s is): the host's hello
  `{ <word>: 'palette' }` is answered with `{ <word>: 'palette', palette: [{ name, vars, value, alpha }] }`, each
  colour as the page made it, in hex, with its transparency; `{ <word>: 'palette', set: { <name>: <colour> } }` sets
  the colours whole, a name left out going back to the page's own.
- **A six-digit hex keeps each variable's own transparency**, so a panel's glass and a line's faintness stay; a colour
  with its own transparency (eight digits, rgba) is taken whole. That is where alpha comes in, once `ColourField` has
  it (moonglass-100).
- **The page's side is `bridgePalette`**: it hears its parent alone, reads only its own document and fetches nothing.
  It names nothing outside its body, so `paletteScript` writes it into a page that cannot bundle it, as it is.
- **The host's side** is pure in `src/core/framepalette.ts` (`paletteHello`, `paletteSet`, `paletteHeard`, each field
  checked) and `useFramePalette` (the colours the app holds, given to the frame as it says its palette and as they
  change, heard from that frame alone) or `usePalette` (held by the part, with Reset).
- **`PaletteBar` is a row an app adds its tools to**, the colours first: a swatch each with its name, a press opening
  `ColourField` with its picker open, Done or Esc back to the swatches, Reset where anything is set; what is set is
  marked by a straight accent bar under it, never a glow. Nothing is drawn where there is neither a palette nor a tool.

## Reasons

- The owner's word, above: a colour seen on the real page is chosen faster than one described.
- A frame of no origin stays whole: the host asks and tells, and the page applies its own colours.
- CSS variables on `:root` are what the kit's looks and most hand-written pages already use: saying a palette is one
  line, and the page's own styles need no change.

## Alternatives considered

- **Every colour variable on `:root`, with no line.** The kit has dozens (tints, chart colours) whose names say nothing
  to a person; a page could not choose what to offer.
- **The host setting a stylesheet in the frame.** It cannot reach a page of no origin, and must not.
- **The protocol in ArgoFab alone, where it was first built.** Mythwright's design pages and site previews want it too;
  the kit is where a framed page's protocols are (0156).

## Consequences

- A page offers only what it names; a colour written into its content (a gradient, a clip's kind) is not offered.
- The app keeps what is set (as an answer, in a document) and gives it back by `useFramePalette`; the kit keeps
  nothing.

## Where it lives

`src/core/framepalette.ts`, `src/preact/framepalette.tsx`, `src/styles/colourbar.css`; `scripts/template.mjs`;
the demo's Framed colours page (`demo/framedcolours.tsx`, `demo/palettepage.html`, written by `build`);
`test/framepalette.test.ts`; `test/framedcolours.mjs` with the shot `colour-bar`.
