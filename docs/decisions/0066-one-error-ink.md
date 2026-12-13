# 0066: One error ink, said by every look

## Status

accepted

## Date

2026-12-13

## Context

A refusal's sentence, a field's problem, a failed row, a toast's error mark and a server's no were each drawn in a red
of their stylesheet's own (`#ff8a8a`, `#ff6b6b`, a fallback after `--mg-bad`). Mythwright's client draws them all in
its theme's `--bad`. A light look made the reds hard to read, and an app could not change them in one place.

## Decision

- **`--mg-error`** is the ink for every refusal, problem and error the kit draws. The base stylesheet gives the glow
  look's; every look says its own (neutral and calm a quieter red, Mythwright's looks their `--bad`, dark and light).
- It is the same at every tier: it is ink, not an effect.
- `test/ink.test.ts` holds every look to saying it, and every stylesheet of the kit and the demo to no red of its own.

## Reasons

- One token lets a look keep its errors readable on its own ground, and an app change them in one place.
- The client moving onto the kit draws its refusals as its theme does.

## Alternatives considered

- **Reusing a tint (`--mg-tint-red`).** Tints colour tags and charts; an error must read as text on any ground.
- **A colour per kind of error.** Nobody asked to tell a refused move from a field's problem by its colour.

## Consequences

- A new part draws its refusals with `var(--mg-error)`, or the test fails.

## Where it lives

- `src/styles/moonglass.css`, `src/styles/looks/*.css`, the kit's stylesheets that draw refusals; `test/ink.test.ts`.
