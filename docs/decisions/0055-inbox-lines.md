# 0055: Inbox lines: read on sight, saved, put away or done, and a list that holds still while pointed at

## Status

accepted

## Date

2026-12-13

## Context

The inventory's sixteenth step: Mythwright's client has an inbox of lines addressed to the person, read as they are
seen, saved, put away or done, with keys, and a list that does not move under the pointer as lines arrive. moon glass
had nothing for it. What the inbox holds stays the app's.

## Decision

- `InboxLines` draws an `InboxSource`'s lines: each a dot while unread, its title and what was said, who and when.
  Save, Put away and Done fade in over its end.
- A line unread that has been in sight for `READ_DWELL_MS` (800 ms) is read. One the person marked unread is not read
  by sight again until it is opened or marked read (`readsBySight`).
- Keys: ↑ ↓ (j k), Home and End go along the lines, at once, so keys pressed quickly go on from where the last left.
  Enter opens. r marks read or unread, s saves, e puts away and d marks done, the last two with Undo in a toast. The
  keyboard goes on to the next line after a line leaves.
- While the pointer is anywhere on the inbox, the list holds still. What arrives is counted at its head ("2 new
  lines"), and a press shows it. A line taken away by somebody else stays faint in its place (`heldOrder`).
- A change the source refuses is said on the list and as a toast.
- Pure: `heldOrder`, `seenLong`, `readsBySight`, `inboxStep`, `changeOfKey`, `changeSaid`, `waitingSaid`.

## Reasons

- Lines that move under the pointer are pressed by mistake. Holding still, and saying what came, keeps a press on the
  line the person meant.
- Reading on sight is how Mythwright's inbox reads; a line marked unread by hand is a promise to come back to it.

## Alternatives considered

- **Holding only while the pointer is over the lines.** The count at the head could not be pressed: moving to it let
  the list go first.
- **Moving the keyboard in the next frame.** Keys pressed quickly were lost to the line the keyboard was leaving.

## Consequences

- An app gives an `InboxSource` (its lines and each change answered) and keeps what a line is and opens.
- `test/inbox.mjs` holds it on the demo's Inbox (Alt+Q), with the shot `inbox-lines`.

## Where it lives

- `src/core/inbox.ts`, `test/inbox.test.ts`; `src/preact/inbox.tsx`, `src/styles/inbox.css`.
- `demo/inbox.tsx`; `test/inbox.mjs`.
