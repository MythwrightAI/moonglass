# 0048: Motion has one source an app can say: system, on or off, read by every part

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab's Turn off animations, on the owner's Windows with Animation effects off: turned on again in the app, pops,
fades and slides stayed instant, since `motionNow()` took in the system's `prefers-reduced-motion` whatever the app
said, as did the backdrop's own reading and `applyTier` when handed the system's wish.

## Decision

- **One choice, on the app**: `app.setMotion('system' | 'on' | 'off')` (`system` by default), carried on the root as
  `data-motion-choice`. `on` moves whatever the system asks; `off` never moves; `system` is the system's wish, or the
  root's own calm as before.
- **Read by every part through one rule**, `calmOf(choice, systemReduced, rootCalm)`: presence (`motionFrom`), the
  glide (through presence), the backdrop's default `calm` (an app's own `calm` function still wins), the slide stage
  and the style sheet (through `data-motion`, which `setMotion` sets and `applyTier` keeps to).

## Reasons

- A person who turned animations on in the app asked for them there; the system's setting is the default, not a veto.
- One place to say it, so no part can disagree with another.

## Alternatives considered

- **Each part taking an option.** Every part would need it passed, and one forgotten would still follow the system.

## Consequences

- An app with its own setting calls `app.setMotion` when it changes; `applyTier(root, tier, calm)` may still be handed
  the system's wish, and the app's choice wins.
- `test/motion.mjs` holds it with the system's reduced motion emulated; `test/presence.test.ts` holds `calmOf`.

## Where it lives

- `calmOf`, `motionFrom`, `MotionChoice` in `src/core/presence.ts`; `applyTier` in `src/core/tiers.ts`; `motion` and
  `setMotion` in `src/core/app.ts`; the backdrop's `calm` in `src/backdrop/layer.ts`; `demo/main.tsx`.
