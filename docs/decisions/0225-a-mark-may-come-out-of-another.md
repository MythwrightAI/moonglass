# 0225: A mark may come out of another, and stands turned where it says so

## Status

accepted

## Date

2026-12-30

## Context

A new mark could only fade in where it would stand, so a picture could not show one thing becoming several. A shape
could turn once round itself but always ended upright, so it could not hold a lever or a hand of a clock
(moonglass-419).

## Decision

- **A mark with a place may say `from`**, the key of another. Arriving, it begins at that one's place, size and angle as
  seen, and as strong as that one is seen: whole out of a whole one. Leaving, while that one is in the new list, it
  goes back into it. Otherwise it fades, as before.
  This changes 0212's rule that arrivals and departures fade, for these marks alone.
- **A mark that others come out of and that is gone is not drawn**, and one that others go back into, not to be seen
  before, is there at the end and not before.
- **A mark with a place may say `angle`**, which it keeps. It glides by the number itself, so the app says which way
  round; `spin` turns once on top of it.

## Reasons

The data says only what belongs to what, so the settled picture still depends on the last list alone, and a run stepped
back shows the same way backwards without a history.

## Alternatives considered

- A list of splits and joins beside the marks. It says twice what two lists already say.
- The shortest way round for an angle. An app could not then ask for a whole turn.

## Consequences

Shapes do not change their form on the way: a circle does not melt into a box.

## Where it lives

`src/core/scene.ts`; `test/scene.test.ts`, `test/scenes.mjs`; [docs/templates.md](../templates.md).
