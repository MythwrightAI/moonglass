# 0211: Rows a finger can press, and a frame as tall as the browser shows

## Status

proposed

## Date

2026-12-24

## Context

The owner asked, 2026-12-24, that an app built on moon glass be usable on a phone. A phone's finger needs about 44 px to press a
row without pressing its neighbour, and an outline's lines and a menu's items were 28 px tall at a look's usual size. A
template's frame was `100vh` tall, which on a phone is taller than what the browser shows under its own bars, so the foot of an
app was out of sight.

## Decision

- **Where the pointer is coarse**, an outline's line and a menu's item are at least 44 px tall (`touch.css`), whatever the
  look's size and density make them. Nothing else is changed, and a mouse sees what the look draws.
- **A template's frame is `100dvh` tall**, with `100vh` before it for a browser that has no dynamic unit.

## Reasons

- The rows are what is pressed one at a time on a phone; buttons and fields already take a size of their own.
- A floor of 44 px leaves a look that is already roomy as it is, and a desktop untouched.

## Alternatives considered

- **A touch density for the whole look** (`--mg-tall` larger on a coarse pointer). Every control, band and gap would grow,
  and a tablet held by a keyboard would lose its rows.
- **Each app raising its own rows.** Every app on a phone would write the same rules.

## Consequences

- An app that lays a narrow page of its own (a drawer, a foot of views) keeps that layout itself; the kit gives the rows.
- `test/touch.test.ts` holds the heights and the frame's height.

## Where it lives

`src/styles/touch.css`, imported by `src/styles/moonglass.css`; `src/templates/templates.css`.
