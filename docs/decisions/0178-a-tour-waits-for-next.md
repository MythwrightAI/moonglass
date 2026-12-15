# 0178: A tour waits for Next

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, on ArgoFab's simulation: it runs on by itself although it offers Next and the rest. One should click
through it, with an Autoplay checkbox somewhere on its card for somebody who wants it to just go through (moonglass-147).
[0165](0165-a-guided-tour-played-inside-its-frame.md) had a tour go on by itself at its pace, with Pause beside Next. The same day a
stop was asked to light what it speaks of, apart from what it presses (moonglass-144).

This entry amends 0165: its going on by itself, its Pause, and Space as the key of it. The rest of it holds.

## Decision

- **A tour waits at each step for Next**: Enter, Space, → or the button, which says Done at the last.
- **Autoplay is a box on the card, off at first.** Ticked, a step goes on by itself once its words have had the time they
  take to read (`tourShows`: no less than the tour's `pace`, no more than 20 seconds), a thin line saying how much of it is
  left. It waits while the pointer is on the card or the keyboard on something in it, and where a step `hold`s. Back and
  Next leave it ticked; unticked, the tour stays where it is. There is no Pause: the box is it.
- **The app keeps what was chosen** (`autoplay`, `onAutoplay`), since the kit keeps nothing of a person's.
- **A step may say what it lights** (`light`), one thing or several, apart from what it presses, looked for again once what
  the step opened stands still. The card covers the least of it and never its heading, and may be moved by hand.
- **Each step is read out once**, with Next.

## Reasons

- A person reads at their own pace and looks at what was lit; a page that moves on has to be chased.
- What a step presses and what it speaks of are often two things: a tab, and the panel it opens.

## Alternatives considered

- **Playing from the start, with Pause made plainer.** It is what the owner found wrong.
- **A fixed pace with Autoplay.** Two lines of words and one word do not take as long to read.

## Consequences

- An app that passes nothing has a tour that waits. One that counted on it going on by itself gives `autoplay`.
- `tourPause` is gone; `tourAuto` turns Autoplay on and off.

## Where it lives

`src/core/tour.ts`, `src/preact/tour.tsx`, `src/styles/tour.css`; `test/tour.test.ts` and `test/tour.mjs`.
