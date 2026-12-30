# 0221: The dock's drawer, once open, stays on the page shut

## Status

proposed

## Date

2026-12-29

## Context

Since 0220 a panel put away in a narrow window stays drawn and hidden, but its element was moved: into the dock's place
of rest as its drawer went, and into a new slot as it was shown again. The browser forgets undo in what is moved (0218),
so 0220 says under Consequences that undo ends there. claude-code asked for it to go on (moonglass-415).

0220 let a drawer drawn always, shut, be, since it would be one more copy of the rules of a drawer's presence. It is not
one: `usePresence` keeps every rule of coming, going and turning round, and only what `ViewDrawer` draws once its
presence says it is gone differs.

This takes back, for a drawer that has been open, that the element "goes back to rest once the drawer has gone", and
that the undo of a panel put away ends there. The rest of 0220 holds.

## Decision

- **A drawer of the dock that has been open stays on the page as it shuts**, hidden and inert, its slot with it. The
  groups are not moved as it shuts or opens. It is one option of `ViewDrawer` (`keptShut`); every other drawer goes as
  before.
- **A shut drawer is out of sight as the place of rest is**: its views are told they are not shown, `putAway: 'down'`
  views are taken down, the keyboard reaches nothing in it, and its scrolls are noted as it begins to shut.
- **Before a drawer was ever opened nothing of it is on the page.** A part put away stands at rest until then.
- **A drawer whose part is no longer put away goes for good**, as when the window is made wide, and what stands in it
  moves to its place.

## Reasons

- Looking something up on a phone and coming back to write on is the ordinary way there, and undo is part of writing.
- A hidden box keeps the browser's undo; a moved one does not. Tried on a bare page first (Chromium, a textarea and a
  contenteditable).

## Alternatives considered

- **Keep the drawer drawn by a second set of rules.** What 0220 refused, and not needed.
- **Keep an undo history of the kit's own.** It would not reach an app's own boxes, and would not be the browser's.

## Consequences

- Undo goes on in a panel put away and shown again. It still ends where a panel changes its place: from narrow to wide
  or back, a phone turned, the layout arranged anew so that the drawer or the group is made or placed anew.
- An element with `mg-part-over` is on the page while shut. What looks for the panel shown over the middle passes over
  one that is `hidden`.
- A shut drawer holds its frame and its few elements more than the place of rest did.

## Where it lives

`src/preact/viewdrawer.tsx`, `src/preact/workbench.tsx`, `src/preact/dockkept.tsx`, `src/core/app.ts`;
`test/dockkept.mjs`; [docs/parts.md](../parts.md); the note in `updates/0.435.0.json`.
