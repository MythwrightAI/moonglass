# 0141: The page's own ground, and quieter inks a look says

## Status

accepted

## Date

2026-12-14

## Context

Every dock group stands on the panel's ground (`--mg-glass`). Mythwright's client stands its page on the page's own
ground (241 in grid iron's light, 12 in its dark) and its panels beside it on the panel's (251, 20), so a page drawn
on the kit reads a shade off throughout. Its quieter parts take quieter inks than the kit's: a column's count and a
table's heads in the faint ink, a card's edge in the line's colour, a side panel's line dim at rest, code on its third
grey, and a bot's name in the info ink. The client's `docs/parity.md` lists them as gaps 217 to 221.

## Decision

- **A dock group's `ground`**: `page` stands it on `--mg-page-ground` where a look says one, else the panel's as before;
  a table's head and frozen columns in it stand on it too. The app says which group holds its pages.
- **Inks as variables a look sets**, each the kit's own where none is said: `--mg-board-count-ink`, `--mg-head-ink` (a
  table's heads in words), `--mg-board-card-edge`, `--mg-outline-ink` (a line at rest; pointed at, chosen or strong it
  is the words' ink) and `--mg-code-ground` (code on a grey ground). Mythwright's looks say them.
- **A message's `nameInk`**: the colour of its sayer's name, the app's by who said it.

## Reasons

- What a group holds is the app's to know; one word on the group keeps the dock's layout as data.
- The inks are a look's, as its colours are: the kit's own looks keep theirs, Mythwright's say its own.
- Who said a message and what kind they are is the app's; the kit draws a colour it is handed.

## Alternatives considered

- **The group with no strip on the page's ground.** A group with no strip is how one shows views; what it stands on is
  another thing, and a group with a strip may hold pages too.
- **Every group on the page's ground in Mythwright's looks.** Its panels stand on the panel's ground beside the page.
- **A name's ink by `kind`.** The kit would carry a table of kinds and their colours that is the app's.

## Consequences

- Grid iron's shots in the kit's checks take the quieter inks (a side panel's lines dim, tables' heads faint).
- An app on Mythwright's looks marks its pages' group `ground: 'page'` to stand them on the page's ground.

## Where it lives

`src/core/dock.ts` (`Group.ground`), `src/preact/workbench.tsx`, `src/core/messages.ts` (`nameInk`),
`src/styles/tiered.css`, `board.css`, `table.css`, `outline.css`, `prose.css`, `looks/mythwright.css`;
`test/grounds.mjs`; the demo with `?ground=page`.
