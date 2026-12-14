# 0127: A settings page as Mythwright's System page

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's System page has its title over a list of sections 200 px wide, each line 28.8 px tall with its mark, and
the chosen section beside it in a panel headed by its title at 15 px (`views/settings.tsx`, `settingsnav.css`). The
kit's settings page (0060) lays the dialog's look out as a page: a list 220 px wide of 34.8 px lines and the section's
title at 18 px with no box and no page title. The client's `docs/parity.md` lists this as gap 155, five readings.

## Decision

- **`look: 'page'`** on `addSettingsPage` (and `SettingsPage`): the page's title in a compact head's room, a grid of the
  list (200 px, 4 px over it and 12 at its left) and the section 24 px beside it, each scrolling by itself; a line
  4 by 8 px in with a transparent 1 px border, the chosen one bold with the gliding mark drawn as the raised grey; the
  section in a `Panel`'s box, its title and action in the box's head.
- **`title`** names the page; the usual is the dialog's title, as before.

## Reasons

- The sections, their order, groups, glyphs, addresses and keys are the same as the dialog's; only their layout differs,
  so it is a look of the part that has them (0060), as the dialog's own looks are options.
- The chosen line's mark still glides (0047): only how the mark is drawn changes.

## Alternatives considered

- **Tokens on the usual look.** The page's title and the boxed section are elements the usual look has not.
- **The app laying out its own page with the kit's parts.** Every app would rewrite the list's keys and addresses.

## Consequences

- A section's body stands inside the box 10 by 14 px in; a section that draws boxes of its own is drawn in the usual look.

## Where it lives

`src/preact/settings.tsx`, `src/styles/settings.css`; `test/system.mjs`; the demo's System (`demo/help.tsx`).
