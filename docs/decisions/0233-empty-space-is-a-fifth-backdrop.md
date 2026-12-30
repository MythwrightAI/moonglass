# 0233: Empty space is a fifth backdrop: few stars, a slow drift forward

## Status

accepted

## Date

2026-12-30

## Context

The backdrop layer (0010) had bubbles, flowers, snow and rain (0167). The owner, 2026-12-30, after trying the messaging
template (0232), asked for a moving empty space behind it, made of our own primitives where they can be. There are none
elsewhere for points in space or their motion, so it is built on the layer's own.

## Decision

- **`space()`** is a scene like the others: few stars at every depth, a third in one faint band, a few slightly blue or
  warm, none twinkling, seen from something that drifts slowly forward. No nebula, planet or glow. A star that passes
  comes in again far away, faded in. A mouse moves the view a very little.
- **`rush()`** on the layer's handle takes the view forward for 1.7 seconds, the stars drawn as short lines. A scene
  with no view to take does nothing. Asked for while the tab is hidden, the window left, the tier flat or motion
  reduced, it is dropped, never played later.
- **`quiet`, 0 to 1**, says how quiet it is, taken in place. It is not called `calm`: in the kit calm is reduced motion.
- **With motion reduced the stars stay and stand still**, where snow and rain are taken away. They are drawn again only
  as something changes, what is read moving among it.
- **The ground is plain**: its own colour, with none of the bubbles' soft light or darker edge, so a part with a ground
  of its own shows no seam and there is no glow.
- **No star is drawn under a pixel and a half of the canvas**, the GPU rungs' own least; a smaller one is drawn that
  large and fainter, so the three rungs show the same sky.
- **Over a light ground none are drawn unless the app says `onLight: 'faint'`** (fainter, fewer, no colour). Which the
  default is waits for the owner.
- **No inspector**: a press on empty ground in a page of messages opens nothing.

## Reasons

- The snow's painters draw a soft disc and a streak already, so there is no fourth painter. They gained a sprite's tint
  in the float that was free and a plain ground; at nought and unasked, snow and rain are drawn as before.
- Stars that are gone with reduced motion would take away the picture for no gain: standing still they move nothing.
- On a pale page grey specks read as dust on the screen, so "none" is the recommendation.

## Alternatives considered

- **Stars worked out in one full-screen shader.** They are dots at fixed places: none has a depth, drifts forward or can be
  veiled by itself, and the shader would be written three times for what the snow's painters do already.
- **The trial's own 2D canvas sketch.** It showed the feel; it has none of the ladder, the manners or what is read.
- **A lower least size in the GPU shaders.** A shape under a pixel flickers as it moves.
- **A plain ground by the bubbles' ground shader with its light at nought.** It darkens its edges even so.

## Consequences

- A scene may now follow a mouse (`point`), take a rush (`rush`) and ask to be drawn again while still as the places
  kept clear move (`redrawsCleared`); each is optional.
- Not done: the messaging template's option and setting, which follow moonglass-430; a mouse only, no touch or tilt.

## Where it lives

`src/core/space.ts` (the model, `test/space.test.ts`), `src/backdrop/weather/space.ts`, the painters beside it,
`src/backdrop/layer.ts` and `scene.ts`; `demo/bubbles/` (`?scene=space`); `test/space.mjs`.
