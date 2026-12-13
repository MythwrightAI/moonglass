# 0070: A dock group may go without its tab strip, and a rail item may run a command and carry a badge

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client in a browser shows one view at a time in place (decision 0046), with no tabs, and its rail holds
Search among the places and the Inbox with what waits on it. moon glass drew a tab strip over every group, and its rail
held views and, apart at its end, commands. The owner's bar for 0.6 is that the client looks no different from today's.

## Decision

- **A group's tab strip is optional**: `strip: false` on a group (`withStrip`, `app.stripGroup`) draws its showing view
  alone. Its views are gone to by places, the rail, commands and keys as ever. A group says nothing of it by default.
- **A rail item runs a view or a command**: `{ command }` stands among the places, drawn as they are.
- **A rail item carries a badge**: a dot (true) or a count (above 0, "99+" past 99), said in its name to a screen
  reader (`badgeOf`).

## Reasons

- Tabs a browser in place would never show are clutter; the same frame then serves both shapes.
- Search and the Inbox are places to a person, whatever they are to the code.

## Alternatives considered

- **Hiding the strip with an app's own stylesheet.** The strip would still take the keyboard's stops and F6's.
- **A second rail for commands.** The client has one rail; it would not match.

## Consequences

- A group with no strip needs another way to each of its views: a rail item, a key or an address.

## Where it lives

- `src/core/dock.ts` (`strip`, `withStrip`, `stripShown`), `src/core/app.ts` (`stripGroup`), `src/preact/workbench.tsx`,
  `src/preact/shell.tsx` (`RailItem`, `badgeOf`), `src/styles/rail.css`; `test/dock.test.ts`, `test/frame.mjs`;
  `demo/shell.tsx`, `demo/main.tsx`.
