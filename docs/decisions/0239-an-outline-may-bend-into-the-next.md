# 0239: An outline may bend into the next, where it says so

## Status

accepted

## Date

2027-01-01

## Context

A shape given as a path glided from place to place, but its outline changed at once. An arm that is raised jumped up,
and the stick in its hand floated after it (moonglass-458). 0225 left it so: shapes do not change their form on the way.

## Decision

A mark of kind `path` may say `bends`. Its outline then goes from the old one to the new number by number, over the same
time and ease as its place, and at the end it is exactly the one given. This changes that consequence of 0225 for these
marks alone; the rest of 0225 holds.

It bends only where both outlines are written with the same letters and as many numbers, and with no arc. Any other
changes at once, as before.

## Reasons

What an arm holds goes straight from place to place, so the hand has to go the same way at the same time. Only the app
knows which shapes are so.

## Alternatives considered

- **Every path bends where it can.** A wheel drawn turned would shrink as it turns, since its points go in straight lines.
- **Any outline into any other.** The kit would have to guess which point becomes which, and the hand would leave the
  stick.
- **Arcs too.** The flags of an arc may be written with nothing between them, and half a flag means nothing.

## Consequences

A circle still does not melt into a box. An app that wants a shape to bend writes its outlines alike. A shape that turns
says `angle` and not `bends`.

## Where it lives

`src/core/scene.ts` (`bending`), `test/scene.test.ts`; [docs/templates.md](../templates.md).
