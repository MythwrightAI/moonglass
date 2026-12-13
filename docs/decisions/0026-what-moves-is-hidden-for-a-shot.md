# 0026: What moves is hidden for a shot, not painted over

## Status

accepted

## Date

2026-12-13

## Context

[0024](0024-shots-held-to-baselines.md) held every shot to a baseline and left out what moves by itself by painting
it over with one colour in both pictures. Painting over is drawn on top of everything: the demo's viewport canvas,
painted over, also covered the dialog drawn above it, so a shot of Help and settings compared nothing of the dialog
and passed whatever it showed.

## Decision

This entry supersedes 0024, keeping all of it but how what moves is left out.

- Every shot a check takes is compared on every run with its baseline in `docs/shots/baseline/`, as a person sees it
  (YIQ distance over 0.1, anti-aliasing forgiven, more than a ten-thousandth of the pixels and at least 24 a change);
  a change fails the check and writes the new shot and a picture of the differences under `test/out/`; `--accept`
  keeps new baselines once a person has looked; `--shots` writes the plain shots for people.
- **What moves by itself is hidden for the shot**, by a stylesheet's `visibility: hidden !important` (over a layer's
  own inline visibility): the backdrop's layers, every other canvas unless the check keeps them, and what the check
  names. The page's still ground behind it is compared in its place, and whatever is drawn above it (a dialog, a
  menu) is compared as it is.

## Reasons

- A comparison that hides what it means to compare passes every change to it, which is worse than none.
- Hiding leaves the layout as it is (visibility, not display), so the rest of the shot is the same picture.

## Alternatives considered

- **Painting over only what is not covered.** The check would have to work out what lies above what; hiding asks
  nothing of it.

## Consequences

- Shots of a dialog or a menu over a viewport compare the dialog or the menu.
- The baselines were taken again, looked at, and every shot check passed in three copies at once.

## Where it lives

- `src/check/baseline.mjs`; the shots in `test/backdrop.mjs`, `flowers.mjs`, `inspect.mjs`, `templates.mjs`,
  `kit.mjs` and `shots.mjs`.
