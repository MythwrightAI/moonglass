# 0238: A message taller than the list is seen from its top as it comes

## Status

accepted

## Date

2027-01-01

## Context

A list of messages read at its foot follows what comes (0082). A message or a card of the app's own that is taller than
the list was therefore seen by its foot: its press was in sight and what one must know before pressing it was not. An
app built on moon glass met it with a card of its own (moonglass-457).

## Decision

This is the one exception to following at the foot: of the messages and own lines that come to a list read at its end,
the first taller than its room is put at the top, and the list stands there until the person scrolls to the end. One's
own message, an older page, a line put in far up, a conversation as it is opened and a line that grows tall later go as
before. 0082 stays as it is.

## Reasons

A long thing is read from its beginning. It is decided once, when the line has measured and before anything is painted,
so nothing jumps.

## Alternatives considered

- **Done by each app.** Every app, the messaging template and its threads would have to measure the list's lines.
- **Also a line that grows tall.** An answer being written is read as it comes, at its foot (moonglass-413).

## Consequences

- A line taller than the room by less than the 24 px that count as the foot is held at its top until the person moves,
  and the next one that comes is followed.
- Only the lines drawn with the list at its foot are looked at; a tall one further up among many is not searched for.

## Where it lives

`src/core/messages.ts` (`linesCome`, `seenFromTop`, `test/messages.test.ts`), `src/preact/messages.tsx` and
`test/tallcome.mjs`.
