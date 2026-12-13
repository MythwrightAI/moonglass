# 0047: The chosen one's mark glides by default in every tab and section list

## Status

accepted

## Date

2026-12-13

## Context

The owner, 2026-12-13, of Help and settings' section list, whose chosen section's accent bar jumped: "by default, can
we make it so the tab underline glides to the next target? We have this default in Mythwright; we'd like it to be the
default for moonglass too." moon glass had `Glide` (decision 0023), used by `Segmented` and an immediate panel's
choices only. Mythwright's client slides one mark per row of tabs and beside the rail (`ui/src/slidemark.ts`): 180 ms,
`cubic-bezier(0.2, 0, 0, 1)`, measured from the row's padding edge with its scroll, held to whole device pixels, put
in place at once as it is first drawn, and at once where less motion is asked for.

## Decision

- **Every tab and section list of the kit has one mark that glides**: the dock's `TabStrip` (the tab showing's
  surface, `mg-tab-mark`), a dialog's section list (the chosen section's surface and bar, `mg-section-mark`), the
  table views' tabs (the underline, `mg-views-mark`), `Segmented` and an immediate panel's choices (as before). While
  a row has its mark, the chosen one draws no indicator of its own.
- **Mythwright's feel**: `GLIDE_MS` is 180 and `GLIDE_EASE` `cubic-bezier(0.2, 0, 0, 1)` for every glide; the mark is
  placed by its transform (and its length) from the row's padding edge with the row's scroll across and down, held to
  whole device pixels (`snapped`); in place at once on first paint; at once with calm motion or at flat.
- **Three ways to stand** (`GlideAxis`, `markBox`): `box` (the whole of the chosen one), `x` (a line along its foot, as
  tall as the mark's own height) and `y` (a bar down its left side, as wide as the mark's own width).
- **One way for a new part**: `<Glide axis="x" class="…" />` inside the row, or `useGlide(rowRef, 'my-mark', { axis })`
  for a row the part draws itself.

## Reasons

- The owner's word, and Mythwright's default: a row's one mark moving says where the choice went.
- A mark of its own, moved by its transform, never lays the row out again, and retargets from where it is drawn
  (0.13.1).

## Alternatives considered

- **A transition on each item's own indicator.** It fades one out and another in; nothing travels between them.
- **The outline's chosen line gliding.** A tree's chosen line is a tint on a line of a long list, as Mythwright's side
  panel has it, not a tab's mark: it stays as it is.

## Consequences

- `test/glides.mjs` reads each mark's own move (180 ms, from the one to the next) on the tab strip, the dialog's
  sections and the view tabs, and its rest on the chosen one; `test/glide.test.ts` holds `markBox`, `snapped` and the
  scroll down.
- The shots do not change at rest: the marks draw what the chosen one drew.

## Where it lives

- `src/core/glide.ts`, `src/preact/glide.tsx` (`Glide`, `useGlide`); `src/preact/tabstrip.tsx`, `src/preact/dialog.tsx`,
  `src/preact/views.tsx`; `src/styles/tabs.css`, `src/styles/dialog.css`, `src/styles/views.css`.
