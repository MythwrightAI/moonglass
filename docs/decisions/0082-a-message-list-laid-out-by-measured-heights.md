# 0082: A message list, laid out by measured heights and kept where it is read

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's channels need a list of messages (the client's inventory, MessageList): windowed, older messages fetched
as it is scrolled up and merged by id, grouped by author within minutes, day lines, a line before what is new, a thread
beside it, words by `Prose`, the keys from message to message, and changes the source answers or refuses in a sentence.
A message is as tall as its words, so the table's arithmetic of one row height (and `spaced`, 0081) cannot lay it out.

## Decision

- **`MessageList`** over a **`MessageSource`** (`messages`, `listen`, `older` with `hasOlder`, `act`): each message its
  author's picture, name, a quiet word and its time, its words by `Prose` (`compact`, the app's `marks`); one carried on
  from the one before (the same author within five minutes, the same day) drawn without its name.
- **Lines of their own heights, measured as drawn**, a guess until then (`laidOut`, `lineAt`, `messagesInSight`): only
  the lines in sight are drawn, each placed by number.
- **What is being read stays put**: the first line whose top is in sight is kept where it is (`keptAt`) as older
  messages come above or a line above changes height; at its foot the list follows what comes (`atFoot`).
- **The keys**: ↑ ↓ from message to message, Home and End to the ends (`messageStep`), Enter the message's thread, drawn
  beside the list from the app's `thread`. An action of the app's is the source's `act`, answered yes, or no with a
  sentence said under the message in the error ink.
- **Days and the new line** are the core's (`entriesOf`, `daySaid`, `carriesOn`, `mergeMessages`).

## Reasons

- Thousands of messages draw only those in sight, as every list in the kit does.
- Keeping the first line whose top is in sight, not the line at the top's edge, keeps what is read still when the line
  above it changes height (one carried on once an older one comes before it).

## Alternatives considered

- **Every message laid out, out of sight ones skipped by the browser** (`content-visibility`), as Mythwright's channel
  does today. Each width laid out every message; a thread of thousands was slow to drag.
- **The table with rows of two lines.** A message is of any height; a cut message would hide what it says.

## Consequences

- A source keeps one array between changes: the list works out its lines again only when it changes.
- A line not yet drawn is placed by a guess until it is; a jump far up lands near, then settles as lines are measured.

## Where it lives

- `src/core/messages.ts`, `src/preact/messages.tsx`, `src/styles/messages.css`; `test/messages.test.ts`,
  `test/messages.mjs` (the shot `message-list`); `demo/channel.tsx` (Alt+Shift+M).
