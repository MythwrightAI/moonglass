# 0016: Inspecting a backdrop's things: a targeting display of the model's own figures

## Status

superseded by [0018](0018-inspecting-by-a-click-the-label-kept-off-the-content.md)

## Date

2026-12-12

## Context

The owner asked (2026-12-12): "when we hover over one of the bubbles, we see a thin line with a tooltip, more of a
cyber gamer feel", "and include details about the bubble's structural integrity (the data points available on the
bubble already)". The backdrop takes no pointer ([0010](0010-a-backdrop-layer-with-scenes-on-the-ladder.md)), and must
not start to: the page's content and controls come first.

## Decision

- **Hover without taking the pointer**: the layer listens to `pointermove` on the document and hit-tests the scene's
  model (`hitAt` in `src/core/inspect.ts`: of the things whose outline, to the wobble's bound, reaches the point, the
  nearest by depth). Nothing over the page's content (the places kept clear) or anything a person can press. A tap
  shows a thing for three seconds. Nothing runs while nothing is hovered and the pointer is still.
- **A targeting display** (`src/backdrop/hud.ts`) on its own 2D canvas above the backdrop and below the content:
  corner brackets snapping in onto the thing, a one-pixel leader from its rim out at 45° and then level to a compact
  label (mono type, field names in small capitals, values aligned right, ticks along its top and faint scanlines), in
  the look's accent. It tracks the thing as it drifts, flips side and goes below near the window's edges
  (`placeLabel`), says RUPTURE at a pop and fades when left. Every line is one device pixel, set on the device pixel
  grid, so nothing is blurred.
- **Every figure is the model's own**: for a bubble its radius, depth, velocity, age, the share of its life used, its
  film's mean and thinnest thickness as the shaders draw them, its wobble, and how and when it ends (its fate is now
  cast as it is born, so a pop's time is known). **Structural integrity** = clamp((thinnest − 30 nm) / (fresh − 30 nm),
  0, 1) × (1 − life used), where fresh = 0.47·T is the film's thinnest point at birth and thinnest = fresh·(1 −
  0.94·smoothstep(0.7, 1, life used)); 30 nm is where a soap film turns black and breaks. A passer is tagged PASSER.
- **Flowers** read out their kind, size, depth, spin, openness (a blossom), fall and drift; petals do not wilt in the
  model, so no wilt is made up: their bar is how far down the window they have come.
- **Manners**: `inspect` (on unless false) and only ever at full: off on the reduced tier, at flat and with calm motion.

## Reasons

- The owner's ask; the readout shows what the model holds, so it can never say something the bubble is not doing.
- Taking the pointer on the backdrop would steal it from the page; listening on the document and skipping the content
  and controls keeps the page first.

## Alternatives considered

- **A DOM tooltip.** Fine for text, but the reticle and leader follow a thing drawn on a canvas thirty times a second,
  and a canvas sets one-pixel lines on the device grid exactly.
- **A made-up integrity (a countdown or a random wear).** The owner asked for the bubble's own data; the film's margin
  over the black-film threshold and its life are both in the model.

## Consequences

- A scene that wants inspecting gives `inspect(x, y)` and `track(id)`; one without them is never inspected.
- `test/inspect.test.ts` holds the hit table, the label on screen near every edge, the integrity formula and the
  readouts; `test/inspect.mjs` holds the display in the browser.

## Where it lives

- `src/core/inspect.ts`; `src/backdrop/hud.ts`; `inspect` in `src/backdrop/layer.ts`; `inspect` and `track` in each
  scene (`src/backdrop/bubbles/index.ts`, `src/backdrop/flowers/index.ts`); the fate in `src/core/bubbles.ts`.
