# 0217: Letters typed stay when somebody else writes the field, where the app says which thing it is

## Status

proposed

## Date

2026-12-27

## Context

A thing's details and a title in place save by themselves. Where two people wrote in one field, the one who saved first
took the other's letters away, and nothing said so. Since moonglass-383 a tag box also shows what was chosen until the app
says something else, so a tag added to one thing could be shown in, and written into, a second thing with the same tags
opened in the same place. claude-code decided moonglass-384 on 2026-12-27, under the owner's delegation: as proposed.

This stands on the rule of moonglass-382 for one's own news, and changes nothing where an app says no thing.

## Decision

- `Inspector` and `TitleField` take `thing`, an id of what they show.
- With the same `thing`, somebody else's value leaves typed letters and a line under the box says it. Enter or leaving
  keeps one's own; Esc takes theirs. With nothing typed, and for a choice, tags and a switch, it is written in at once.
- Another `thing` begins every box anew: letters, what was sent, the line, a reason, the undo history, what is open.
- Without `thing`, their value is written in as before.
- `TagBox`, `PillBox`, `OptionsList`, `DateField` and `NumberBox` used alone take no option: a `key` of the thing does it.

## Reasons

- Nobody loses what they are typing, and nobody writes over a change without being told.
- A box cannot tell by itself whether a new value is somebody's change to this thing or another thing. Two things may hold
  the same words and the same tags. So the app has to say it, and an app that does not keeps what it has, so that no
  letters can go to the wrong thing.

## Alternatives considered

- **Their words written over at once.** It is what was wrong: letters lost with nothing said.
- **The two texts joined.** A field of a few words has no good joining, and nobody would have chosen the result. A text
  two people write live has its own way (moonglass-323).
- **A question in a dialog.** It takes the keyboard from the person who is typing, for something that can wait.

## Consequences

- An app has to hand `thing` for any of this.
- A value the app writes in another form than it was sent (a trimmed name) is known for one's own only as far as the box
  reads the two as the same. Where more was typed before it came back, it is said as a change.
- A change still under way stays known after somebody else's value, so that its own news is never said as theirs.

## Where it lives

`heardOver` and `theirsSaid` in `src/core/textchange.ts`, `meet` in `src/preact/savedtext.ts`, `src/preact/inspector.tsx`,
`TitleField` in `src/preact/fields.tsx`; `test/theirs.test.ts`, `test/othersaved.mjs`; the notes in `updates/0.406.0.json`.
