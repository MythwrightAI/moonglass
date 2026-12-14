# 0109: The bar's menus and link box, a block's lines, and the faces at a page's head

## Status

accepted

## Date

2026-12-14

## Context

Road step 9 (the client's gap 110) left the parts of Mythwright's page editor that 0.84.0 (0106) did not draw: the bar
over chosen words opens Text colour, Background and Turn into as menus under it and a box asking where a link leads
(`write/barbuilt.ts`, `inks.css`); a block's grip opens the client's menu with Turn into, Duplicate, Move up and down,
Comment and Delete (`write/handled.ts`); and everybody else on a page is a face at its head (`topiclive.css`). The
colours are Mythwright's palette of eight names, each a colour of the look, kept in a page by name only (its `inks.ts`).
The editor engine stays the app's; whether the kit holds one waits on the owner and the analyst.

## Decision

- **A bar tool may carry a `menu`** (`BarMenu`: a heading, lines with a swatch and a check), drawn under the bar inside
  it as Mythwright's, or over it where the window has no room (`barMenuAt`); a line pressed is `onTool(tool, line)`. The
  keys: ↓ or Enter on the tool opens it on what is checked, ↑ ↓ Home End in it, Esc back to the tool, and a line chosen
  by the keys gives them back to the tool once the app has acted.
- **The palette is the kit's by name** (`WORD_INKS`, `inkMenu`, `InkFace`, the classes `mg-ink`, `mg-ink-face`,
  `mg-ink-swatch` with `data-side` and `data-ink`), each name a colour of the look as Mythwright maps it: grey the faint
  ink, amber a card's, green the good, blue the note's, red the error's, purple a record's, rose and olive mixed.
  `TURN_INTO` and `turnMenu` are Mythwright's Turn into.
- **The link box is the bar's** (`link`, `onLink`, `onLinkPutAway`): under the tools, taking the keys, Enter sending, Esc
  shutting it with the bar still there.
- **A block's menu is the kit's menu** with Mythwright's lines (`blockMenuItems`), opened by the app at the grip; no
  second menu look is made for it.
- **`LiveFaces`** draws the others at a page's head: 26 px faces, each 6 px over the next, a 2 px ring of the ground,
  an agent's square, a button where the app follows a face.

## Reasons

- The client's editor draws all of its bar and its block menu from the kit, whatever engine it writes with.
- Colours by name keep a page's words free of CSS, as Mythwright keeps them, and follow the look.

## Alternatives considered

- **The bar's menus as the kit's registered menus on the body.** Mythwright draws them inside the bar, narrower and
  plainer than its other menus, with swatches; on the body they would not move with the bar.
- **A palette of the kit's own tints.** The words would change colour between the client and the kit.

## Consequences

- An app gives each menu its lines and does what is chosen; what the words are (their colour, their line) is its to say.
- `FormatBar` moved to `src/preact/formatbar.tsx`; its props only grew.

## Where it lives

`src/core/inks.ts`, `src/preact/formatbar.tsx`, `src/preact/blockhandle.tsx` (`LiveFaces`), `src/styles/inks.css`;
`test/inks.test.ts`, `test/barmenus.mjs`; the demo's Writer.
