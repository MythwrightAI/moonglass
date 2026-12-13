# 0024: Every shot is held to a baseline

## Status

superseded by [0026](0026-what-moves-is-hidden-for-a-shot.md)

## Date

2026-12-13

## Context

The browser checks took shots for people to look at (`--shots`), but nothing compared them: a change to how a part
looks passed every check unless someone opened the pictures. The owner agreed (2026-12-13) that moon glass should
handle almost all of an app's visual layer, so how it looks has to be checked as well as how it behaves.

## Decision

- **Every shot a check takes has a committed baseline** in `docs/shots/baseline/`, and every run of the check
  compares the new shot with it (`src/check/baseline.mjs`). `--shots` still writes the plain shots into `docs/shots/`
  for people.
- **The comparison is as a person sees it** (`src/check/imagediff.mjs`, pure, with node's zlib for PNG and nothing
  downloaded): a pixel differs where its colour moves further than 0.1 in YIQ space, and a difference on an edge drawn a
  little differently (anti-aliasing) is forgiven. A shot has changed when more than a ten-thousandth of its pixels (at
  least 24) differ; the check then fails and writes the new shot and a picture of the differences under `test/out/`.
- **What moves by itself is left out**, painted one colour in both pictures: every canvas (a backdrop's scene, a
  viewport, a meter, a display), and what a check names (a top bar's running figures, a word that fades). Shots are
  taken at rest: fonts in, two frames drawn, no caret, transitions at their end.
- **`--accept` keeps the new shots as the baselines**, after a person has looked at them. A shot with no baseline fails
  and says so.

## Reasons

- A look that changes unnoticed is the kind of fault the owner reports from using an app, not from reading a check.
- Leaving out what moves by itself keeps the comparison stable without freezing each scene's time, which would reach
  into every scene; the scenes' look is held by their own pixel checks (brightness and colour counts, the effects'
  pixel table).

## Alternatives considered

- **Freezing time with a seed for the backdrop scenes.** Their shots would compare the scene itself, but every scene
  and the inspector would need a way to be stopped and stepped by the check; the scenes' own checks already hold what
  they draw.
- **A pixel-exact comparison.** It fails on anti-aliasing and font hinting from one run to the next.
- **A library for the comparison.** Nothing is downloaded (the repository's rule); the comparison is about 150 lines.

## Consequences

- A change to a part's look fails the checks that show it until its baselines are accepted, which puts the new
  pictures in the commit for review.
- The checks take their shots on every run, not only with `--shots`, which costs a few seconds each.
- `test/imagediff.test.ts` holds the PNG reader and the comparison; each check was run in several copies at once with
  no false failure.

## Where it lives

- `src/check/baseline.mjs`, `src/check/imagediff.mjs`, `src/check/png.mjs`; `docs/shots/baseline/`; the shots in
  `test/backdrop.mjs`, `flowers.mjs`, `inspect.mjs`, `templates.mjs`, `kit.mjs` and `shots.mjs`.
