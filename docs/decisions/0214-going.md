# 0214: A removal warning lasts through the last day

## Status

proposed

## Date

2026-12-26

## Context

0200 checks whether the app's commit already holds the change. An app can pass the note while still using the option.

## Decision

Make an exception for `going`. Ask again while the source has the target and the warning stands.
Through `after` inclusive, report its places separately. The following UTC day each use counts as work,
even where the person settled that place before. A later `gone` note names the removed option or function under
`typescript.find.itself`. Keep the envelope of 0200.

## Reasons

Passing a version tells us nothing about whether the app has stopped using a feature. A dated warning
lets maintainers plan the change and keeps it visible when they try a batch of apps.

## Alternatives considered

- Repeating the note at each release would need new ids and lose the connection to settled places.
- Failing immediately would give the app no time to change.

## Consequences

A previously clear report can start failing on a new day with no change to the app.
The batch check compares compiler faults, warnings and places left across runs. Runtime changes still need an app's own checks.

## Where it lives

`scripts/updates.mjs`, `scripts/update.mjs`, `scripts/tryapps.mjs`, `test/tryapps.test.ts`, `updates/README.md`.
