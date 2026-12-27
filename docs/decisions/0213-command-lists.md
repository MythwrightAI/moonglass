# 0213: List commands where the app has what they need

## Status

proposed

## Date

2026-12-26

## Context

An editor with one fixed panel offered zoom, pan, board navigation and ways to close its only tab. Apps had to remove
commands by id and check that list after every upgrade.

## Decision

Use a command's `shown` to offer it where the app has what it needs. Ask when drawing the palette, shortcut sheet
and template menus. A surface in the page counts even while the keyboard is at the menu. Keep the command registered,
its bindings and its own test of whether it can act now. Keep the exclusions of 0179.

## Reasons

An app can gain a second tab or mount a surface after it starts. A person looking up a key has often left the place
where it applies.

## Alternatives considered

Removing registrations would break calls by id. Testing only the current focus would hide commands as the palette opens.

## Consequences

A listed command can still need a selection, a previous step or a surface the person has entered. A menu omits separators
left at either end or next to each other after filtering.

## Where it lives

`src/core/app.ts`, `src/core/places.ts`, `src/templates/kit.tsx` and `test/stays.mjs`.
