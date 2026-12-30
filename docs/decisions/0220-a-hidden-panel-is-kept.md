# 0220: A panel folded or put away is hidden, not taken down

## Status

proposed

## Date

2026-12-29

## Context

A folded panel, and a panel put away in a narrow window, had its views taken down and built again as it was shown.
Half-written words, undo and what had been opened in it were gone unless the app kept them. Since moonglass-409 a panel
shown over the middle goes whenever something is opened in the middle, so looking something up lost what was being written.

This takes back what 0186 says under Consequences ("A panel put away is taken off the page, as a folded one is") and
what 0218 left there ("the views of a folded group and a part put away in a narrow window are made anew"). The rest of
both holds. claude-code said to build it (moonglass-414), with two bounds: the cost of hidden panels is measured, and an
app can still have a panel of its own taken down.

## Decision

- **A folded group keeps its views** drawn in its body, hidden beside the strip. They are told they are not shown, as a
  tab that is not the active one is.
- **So does a group put away.** It has a kept element as a group in the tree has (0218). While no drawer shows it, the
  element stands in the dock's place of rest, hidden and inert; the drawer has a slot it is moved into, and it goes back
  to rest once the drawer has gone.
- **Nothing is built before it is seen.** A view is drawn as its group is first shown. It is taken down as it is closed,
  leaves the dock or is taken from the registry.
- **`putAway: 'down'` on a view** has it taken down as before.
- **What stays hidden is not drawn again** at each change of the dock. A view still draws what it hears of itself.
- A scroll that being hidden or moved loses is noted before and put back once the panel is in sight, and again when its
  slide is over.

## Reasons

- Words lost by looking something up are worse than the memory a hidden panel holds (claude-code, moonglass-414).
- A tab that is not shown has always been kept so.

## Alternatives considered

- **Every app keeps what would be lost, with `useKept`.** Each app and each box has to think of it, one that does not
  loses a person's words, and undo, a page in a frame and what is open inside a part cannot be kept so at all.
- **The drawer drawn always, shut.** It would be one more copy of the rules of a drawer's presence, and it could not hold
  a panel that is folded or in the tree.

## Consequences

- A view goes on living while its panel is hidden: its effects, timers, listeners and frame drawing, and a popover or
  dialog it has on the page's body. A view that stopped by being taken down has to stop when hidden, or say `down`.
- Undo goes on in a panel folded and unfolded, which does not move. A panel put away, or one that goes from narrow to
  wide and back, is moved, and the browser's undo ends there, as 0218 says.
- Hidden panels hold memory. Ten test panels, each with a textarea, 400 lines and a page in a frame, folded: 10.7 MB of
  JS heap and 12,441 nodes against 2.6 MB and 211 taken down; no frame asked for and no task at rest either way. The demo
  at 390 px, its seven views opened once and put away: 11.3 MB and 1,739 nodes against 10.9 MB and 1,655.
- Showing a panel again in the demo at 390 px takes 14 ms against 15 ms taken down (two frames waited, median of three).
- A list that keeps its own place says so on the box it scrolls (`data-own-place`), and no place is put back in it: the
  kit's messages and log, and a table while it follows its end. The log measures its lines again as its width changes.
- What is put back once the slide is over is left out where somebody has turned the wheel, pressed, touched or typed in
  the panel since.

## Where it lives

`src/preact/workbench.tsx`, `src/preact/dockkept.tsx`, `src/core/dockways.ts`, `View.putAway` in `src/core/app.ts`;
`test/dockways.test.ts`, `test/dockkept.mjs` (`--measure` for the figures); [docs/parts.md](../parts.md); the note in
`updates/0.434.0.json`.
