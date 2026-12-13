# 0013: A passer now and then drifts behind the content

## Status

accepted

## Date

2026-12-12

## Context

[0012](0012-the-flow-goes-round-the-content.md) made every bubble go round the page's content. Seeing it in ArgoFab,
the owner said (2026-12-12): "can occasionally let a bubble float past behind (very rarely)". This entry makes one
exception to 0012's rule that the content is never crossed; the rest of 0012 holds.

## Decision

- **A passer** is an ordinary bubble that ignores the places kept clear: it goes on the free curl flow, with the lift
  3.5 times as strong as the others' so it passes rather than lingers (about forty seconds on screen at speed 1).
  Every other bubble keeps to the flow round the content.
- **They come as a Poisson process** in the scene's time, a mean of `passEvery` seconds apart (75; 0 for never). One
  due while another is on screen waits for it to leave, so there is never more than one; one due with no path across
  the content just then is tried again two seconds later, still due.
- **Chosen to cross**: a passer starts at an edge and is kept only if the free flow and its lift carry it behind a
  place kept clear within ninety seconds; it is of modest size (depth 0.15 to 0.55), never the nearest and largest.
  It is always a new bubble, never one a moved place caught inside.
- **Drawn fainter over the content** (`passAlpha`, 0.5), so the text stays readable; glass blurs it besides.
- **At full only**: none on the reduced tier or with calm motion, and one there when the tier drops becomes an
  ordinary bubble, kept out as 0012 says.

## Reasons

- The owner's word: a rare, quiet surprise, not an intrusion.
- A Poisson process has no rhythm a person could notice; a fixed interval would.

## Alternatives considered

- **Letting the ramp leak a little, so any bubble may cross.** Many bubbles crossing a little is the intrusion 0012
  removed; one now and then, whole, is what was asked.
- **A passer at any size.** A large near bubble over the text is an intrusion; a modest one reads as passing behind.

## Consequences

- An app that wants the content never crossed sets `passEvery: 0`.
- `test/flow.test.ts` holds the count to the rate, one at a time, crossing the content, the others still kept out;
  `test/backdrop.mjs` sees one pass in the browser.

## Where it lives

- `src/core/bubbles.ts` (`pass`, `passerBorn`, `crossesClear`, `passingAlpha`, `PASSER_LIFT`), `test/flow.test.ts`,
  `test/backdrop.mjs`.
