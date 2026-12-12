# 0009: Presence: one primitive for appearing and leaving, decided by the tier and the motion

## Status

accepted

## Date

2026-12-12

## Context

Each overlay in the kit came in its own way (the palette and the shortcuts sheet rose over 420 ms, the menus and a
pin's dialogue appeared at once) and every one of them left at once, torn out of the page the moment it was closed.
ArgoFab wrote its own CSS entrance for the lines under Connect agent, with its own rules for reduced motion and the
flat tier. The owner said (2026-12-12): "can we also add that as a feature of moonglass, when people are building
things like modals, drawers, etc. we make it really easy to setup animations for appearing and disappearing", and
then: "can you make sure the dismiss flow also uses a smooth exit animation?" moon glass is primitives with
semi-opinionated defaults an app may replace (0008, "think of moonglass like zig").

## Decision

- **Presence is one small primitive.** A thing that appears goes through four phases: gone (not in the page),
  entering, shown, leaving; it stays in the page until leaving ends, however it is dismissed. The phases and the
  plan are pure (`src/core/presence.ts`); the binding (`usePresence(show)`, `<Presence show kind>`) keeps the phase
  and puts classes (`mg-presence mg-presence-<kind> is-<phase>`) and a style on the element.
- **Whether it moves is decided by the tier and the motion, not by each component:** at *full* the kind plays; at
  *reduced* every kind is a fade at three quarters of the time; at *flat*, or when the person asked their system for
  reduced motion, it appears and leaves at once. The root's `data-tier` and `data-motion` (as `applyTier` puts them)
  and the system's `prefers-reduced-motion` are read as each change begins.
- **The kinds are few and named by their motion:** `pop` (a small rise and grow from its origin: a menu, a popover),
  `fade`, `scale` (a dialog), and `slide-left`, `slide-right`, `slide-up`, `slide-down` (the way it moves as it
  comes; a drawer on the right is `slide-left`). Only `transform` and `opacity` move, so nothing around it is laid
  out again. The origin (`transform-origin`) and a slide's distance are the app's to set.
- **Durations and easing are tokens** (`--mg-motion-enter` 180 ms, `--mg-motion-leave` 130 ms,
  `--mg-motion-ease-enter`, `--mg-motion-ease-leave`), read by the binding; leaving is quicker than coming.
- **Every overlay of the kit uses it**, so they all appear and leave the same way; focus handling stays each
  component's own (in as it appears, back as it is dismissed), and a leaving element is inert.

## Reasons

- The owner's words above: appearing and leaving made easy for anyone building a modal or a drawer, and a smooth exit
  on every way of dismissing.
- Leaving is the hard half: an element must outlive the state that closed it. Written once, with its phases tested,
  no app writes that bookkeeping again.
- The tiers (0008) already say how much motion a person gets; one place that reads them keeps every overlay honest
  about reduced motion and the flat tier, instead of each restating the media query.

## Alternatives considered

- **CSS only (`@starting-style`, `transition-behavior: allow-discrete`).** Handles entering, and leaving only for
  elements that stay in the DOM with `display` toggled; Preact removes the element, and the tier rules would still be
  written per component.
- **An animation library (Framer Motion's `AnimatePresence`, react-transition-group).** A dependency the kit may not
  take (nothing is installed here), and more than an editor's overlays need.
- **Web Animations driven from JS each frame.** Precise and interruptible, but the work belongs to the compositor;
  CSS keyframes run there with nothing in the app's frame loop.

## Consequences

- A component that opens and closes renders through presence; it never returns `null` the moment it is closed.
- An interrupted change starts the other phase from its own beginning (a keyframe restarts), a short jump at these
  lengths.
- A thing taken out of the page by its parent (the parent itself unmounted, a route changed above it) cannot play
  its leaving; presence keeps it only while it is still rendered.
- An overlay with `position: fixed` drawn inside a panel is held to the panel at full (its glass's backdrop filter
  is a containing block); overlays are drawn at the app's root, as the palette is and the demo's Motion view does.

## Where it lives

- `src/core/presence.ts` and `test/presence.test.ts`; `src/preact/presence.tsx`; `src/styles/presence.css` and the
  tokens in `src/styles/moonglass.css`.
- The palette, the shortcuts sheet, the tab strip's list, the composer's menu and the pins in `src/preact/`.
- `demo/motion.tsx` and `test/presence.mjs`.
