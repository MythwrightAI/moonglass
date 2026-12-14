# 0152: A list of many choices, in groups, with a find box

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on Mythwright's decide blocks (mythwright-1479) and ArgoFab's interview (argofab-14): there is to
be no small cap on the choices a question offers, but a long list needs a proper way through, and an agent may break
the choices into groups. Mythwright's decide block draws up to sixteen choices as one segmented control, a grid of two
columns past four and three past eight, the first ten pressed by their numbers. moon glass had `ChoiceCards` (a few
options, each with its sentence) and `Segmented`, neither made for dozens of choices in groups.

## Decision

- **A list of many choices is a `ChoiceList`**: the choices as Mythwright's decide grid draws them (a row of pills up
  to four, two columns up to eight, three past), laid in the groups the app names, each under a `SmallHeading` with its
  count and folded past `foldPast` (6) with "N more" to open it.
- Past `findAfter` (12) choices a find box stands over them, narrowing them to those with every word typed in their
  words or group; nothing is folded while words are typed, and a group with none found is left out.
- One is chosen, or several with `many`. The keys are the decide grid's: one stop of Tab, the arrows walking the choices
  as laid across the groups, Enter or Space, and 1 to 9 and 0 for the first ten shown; ↓ goes from the box into them,
  Enter there takes the first found, Esc empties it, and ↑ from the first row goes back up to it.
- What a press makes of the choices is worked out by the core (`choiceToggled`) and said to the app, which keeps it and
  may refuse it (Mythwright's "the last is not taken off" is the app's rule).

## Reasons

- It is how Mythwright draws a decide block today, so a block of sixteen looks as it did and a block of sixty is the
  same part grown, not another.
- Groups named by the app let an agent arrange a long list; folding and the find box keep it short to read.
- Laying out, narrowing, folding and walking are plain functions (`src/core/choicelist.ts`), tested apart.

## Alternatives considered

- **`ChoiceCards` grown with groups.** Its cards each carry a sentence and stand one under another; dozens of them would
  be pages long, and it is a radio group of one alone.
- **A select with a find box (a combobox).** It hides the choices until opened; a question on a page shows what may be
  answered, as Mythwright's does.
- **Columns by the choices shown.** The grid would change its columns as words are typed; they are set by all the
  choices, so a narrowed list keeps its place.

## Consequences

- The grid is at most 704 px wide (Mythwright's 44rem), two columns under 760 px of window, and the arrows read the
  columns as drawn.
- Corners are the kit's (about 2 px) where Mythwright's are 8 and 6 px: the owner's rule for moon glass.

## Where it lives

`src/core/choicelist.ts`, `src/preact/choicelist.tsx`, `src/styles/choicelist.css`; the demo's Long choices
(`demo/longchoices.tsx`); `test/choicelist.test.ts` and `test/longchoices.mjs` with the shot `long-choices`.
