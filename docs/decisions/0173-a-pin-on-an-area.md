# 0173: A pin on an area

## Status

accepted

## Date

2026-12-15

## Context

ArgoFab's argofab-46 comments on an area of a page (a box), not only a spot. moon glass's `Pins` knew only points, so
ArgoFab drew the box over Pins itself and placed Pins' draft at the box's corner by a click of its own
(`ui/areas.tsx` there): its drag, its keys and its boxes, kept beside a part that should hold them (moonglass-131).

## Decision

- **A pin is a spot or an area**: `Pin` keeps `w` and `h` beside `x` and `y` (fractions of the surface, the corner on an
  area), and `onCreate` is told them where a comment is on one.
- **Drawn by the kit**: in comment mode a drag past 6 px draws a dashed box and opens the draft at its corner; a click is
  still a spot. With the keyboard on the surface the arrows move a cursor a fiftieth of it, Enter begins a box and Enter
  again ends it (a spot where it did not move), Esc leaves it. The draft's composer is given the keyboard.
- **A pin on an area is its box**: faint in the accent, its number the marker at its corner, lighter while the marker is
  pointed at or open. The sums are pure (`areaOf`, `cursorMoved`, `isArea` in `src/core/pins.ts`).

## Reasons

- What ArgoFab built round Pins is what any app commenting on a page wants; one part keeps it alike everywhere.
- The keys and the pointer draw the same area, as every surface of the kit has both.

## Alternatives considered

- **Areas as an app's overlay, as ArgoFab had it.** Each app would draw its own boxes and drive Pins by clicks it makes.
- **A rectangle tool apart from Pins.** A comment and the area it is on are one thing; two parts would have to agree.

## Consequences

- ArgoFab drops `ui/areas.tsx` and hands its pins' `w` and `h` to Pins.
- A spot is what it was; an app that keeps no `w` and `h` sees no change.

## Where it lives

`src/core/pins.ts`, `src/preact/pins.tsx`, `src/styles/pins.css`, the demo's Pins (`demo/pins.tsx`); `test/pins.test.ts`
and `test/pins.mjs`.
