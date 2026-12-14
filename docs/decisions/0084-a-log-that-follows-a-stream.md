# 0084: A log that follows a stream, and a message list's parts and reveal

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's runs, turns and services show what a program wrote: what is kept read first, then each line as it comes,
the box kept at its foot (the client's `StepLog` and `LogBox`, item 42). Its long logs are cut to a window of lines
and a "Show earlier" press. Beside it, the client's channels needed three things more of `MessageList` (0082, gap 70):
the app's content under a message's words, the app's initials, and a message brought into sight from an address.

## Decision

- **`LogView`** over a **`LogSource`** (`lines`, `listen`, `earlier` with `hasEarlier`, `letGo`): lines merged by
  their number (`mergeLines`), drawn monospace on Mythwright's measures (12 px on 18 px rows, 10 px and 12 px inside),
  each its time and level said quietly before it and its tone by its level (`logTone`: an error in the error ink).
- **Windowed by measured heights**, as `MessageList` is (`laidOut`, `messagesInSight`, `keptAt`): lines wrap by
  default, or stay one row each (`wrap={false}`) with the view scrolled sideways.
- **It follows at its foot**; scrolled up, what is read stays still as lines come, and a button over the foot counts
  them (`cameSaid`) and goes back down. Earlier lines are asked of the source near the top, the line saying the start
  was let go of drawn once none are left.
- **A search within it and Copy** in a row over it (`tools`): Ctrl+F or / from the lines, Enter and Shift+Enter (F3,
  Ctrl+G) between the lines found, round the ends (`linesFound`, `foundStep`, `foundSaid`); Copy gives the words a line
  a line, or with times and levels (`copyWhole`). The app's own tools end the row (`end`).
- **`MessageList` takes `parts`, `initials` and `reveal`**: the app's content under a message's words, in the line and
  measured with it (each drawn line watched as it changes height); the app's initials passed to its avatars; and a
  message brought into sight with the keyboard, older pages asked for until it comes.

## Reasons

- A log of tens of thousands of lines draws only those in sight, so the client's window of lines and its Show earlier
  press become a matter of how much the source keeps, not of how much the page can draw.
- Counting what came while the person read above says the log moved on without moving what they read.

## Alternatives considered

- **Every line in the page, the browser left to skip what is out of sight.** The client's box does this for its
  window; a long log was slow to scroll and to search.
- **Rows of one height only, laid out by arithmetic.** Fast, but Mythwright's step log wraps; one row each is kept as
  an option.
- **Search as a filter showing only the lines found.** A line's neighbours say what it means; it marks them in place.

## Consequences

- A source keeps one array between changes; the view lays its lines out again only when it changes.
- A part of the app's under a message may change height at any time: the list measures it again as it does.

## Where it lives

- `src/core/logs.ts`, `src/preact/logs.tsx`, `src/styles/logs.css`; `test/logs.test.ts`, `test/logs.mjs` (the shot
  `log-view`); `demo/stream.tsx` (Alt+Shift+L).
- `src/preact/messages.tsx` (`parts`, `initials`, `reveal`); `test/messages.mjs`; `demo/channel.tsx`.
