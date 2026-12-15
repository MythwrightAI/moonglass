# 0162: Keyboard focus is a soft glow, and glides with a row's mark

## Status

accepted

## Date

2026-12-14

## Context

The kit's `:focus-visible` was `outline: 2px solid var(--mg-accent)`, and some 27 parts said the same of their own. Two
words from the owner, 2026-12-14. On Help and settings (moonglass-116): "I thought part of moonglass would be that the
accent line would glide to the next section". The mark there did glide ([0047](0047-the-chosen-ones-mark-glides-by-default.md));
what jumped was the keyboard's ring, drawn on the section itself and moving at once with the choice, clipped to a line
above and under it by the list. On ArgoFab's Copy agent instructions with the keyboard on it (moonglass-117): "don't
use a border like this for the focus, can we just use a box shadow or something?".

This entry amends how 0047's rows draw the keyboard; the glide itself holds as 0047 says.

## Decision

- **Focus is a glow**: `--mg-focus-glow`, by default a faint 1 px edge in the accent at 45% and a 10 px blur at 40%, no
  ring drawn (`--mg-focus-ring` transparent); `--mg-focus-glow-inset` the same inside, for a part that marks focus
  within its box. A look changes them by `--look-focus-glow`, `--look-focus-glow-inset` and `--look-focus-ring`.
- **At full and reduced** the glow is drawn and the ring is transparent. **At flat**, and with no tiers worn, the ring is
  the accent, 2 px, and there is no glow. **In forced colours** the ring is the system's highlight, since a shadow is not
  drawn there. Focus is never lost.
- **A part that drew its ring as a 2 px shadow inside** (a graph's or a chart's stage, the slide stage, a day) draws
  the inset glow instead, its ring under it as everywhere.
- **A part with a shadow of its own keeps it**, the glow added (a pressed tool's chosen glow, a speed's mark, a
  calendar row's edge). A look's chosen glow is a list of shadows, never `none`, so the two can be put together.
- **In a row whose choice follows the keys** (a dialog's sections, a settings page's, the dock's tabs, `Segmented`, an
  immediate panel's choices: `Glide focus`), the keyboard on one of its choices is drawn on the row's mark, inside it,
  so it glides with the mark and at once where the mark moves at once; that choice draws nothing of its own. Anything
  else in the row (a strip's menu button) shows the keyboard as everything else does.
  Rows where Tab moves among tabs without choosing (view tabs, a drawer's tabs, the icon picker's shelves) keep focus on
  the tab, since the keyboard and the choice can be apart there.

## Reasons

- The owner's words, above.
- A ring a frame ahead of a mark that glides reads as the mark jumping; one mark carrying both moves once.
- A glow says where the keyboard is without drawing a border the eye takes for part of the control.
- A plain ring at flat and in forced colours, because a shadow is what those settings take away.

## Alternatives considered

- **The glow on the section, leaving the mark as it was.** The glow would still jump while the mark glides.
- **`filter: drop-shadow`.** It glows the letters of a button with no ground, not its box.
- **No ring at flat either.** Flat draws no glow, so focus would be lost there.

## Consequences

- The keyboard is drawn as a glow wherever the kit drew the accent's ring; shots with the keyboard on something are
  taken again.
- An app's look that sets `--look-chosen-glow: none` loses the glow on a pressed tool with the keyboard on it; the kit's
  looks say `0 0 #0000`.
- `test/focusglow.mjs` holds every thing Tab reaches on the demo to the glow, a mark of its own or a ring, and none left
  as at rest.

## Where it lives

`src/styles/tiered.css` (the variables), `src/styles/moonglass.css` (`:focus-visible` and the rows' marks),
the parts' own focus rules under `src/styles/`, `src/preact/glide.tsx` (`focus`), the looks' `--look-chosen-glow`;
`test/focusglow.mjs`, `test/glides.mjs`.
