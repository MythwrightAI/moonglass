# 0150: A settings section's own marks, words beside its title, and several panels

## Status

accepted

## Date

2026-12-14

## Context

Gaps 196, 197, 198 and 272 of Mythwright's client. Mythwright's System marks each section with a drawing of its own
(`settings-nav-mark`, `kindSign`), heads several of its panels with words in the dim ink after the title (Credentials:
"what agents and scripts sign in with"), lays its Workspace section as three panels, and says beside its Theme panel's
title that the theme is kept with the account. moon glass's settings page (0060, 0127) took a mark from the kit's set
only, a head of a title and an action, and boxed a section once; its `Panel` took a title alone.

## Decision

- A `DialogSection` may say `mark` (a path on the kit's 24-unit square, or the app's drawing) in place of `glyph`,
  `said` (words beside its title) and `panels` (each with its own id, title, words, action and body, boxed apart, 20 px
  between).
- `Panel` takes `said`: words beside its title in the dim ink, taking the room, the title as wide as its words.

## Reasons

- Each is how Mythwright's System draws it, and the client is to look as it did.
- The marks are the app's own (moon glass never names an app's kinds), so they are its data, as `Glyph path` is.

## Alternatives considered

- **Several sections in place of several panels.** Mythwright lists the Workspace once; three lines in the list would
  not be its list.

## Consequences

- A section with `panels` draws neither its own `body` nor its `action`: each panel brings its own.

## Where it lives

`src/core/dialog.ts`, `src/preact/settings.tsx`, `src/preact/panel.tsx`, `src/styles/settings.css`, `demo/yard.tsx`,
`test/yardsettings.mjs`.
