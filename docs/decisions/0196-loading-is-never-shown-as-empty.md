# 0196: Loading is never shown as empty

## Status

proposed

## Date

2026-12-18

## Context

A list in an app starts with nothing and fills once its data comes. Every part of the kit that shows a list drew one that
held nothing as empty, so each said "nothing here" while it was still finding out: an inbox with messages waiting did after a
page was loaded afresh. Each app had to think of it by itself, and the kit gave it nothing to use (moonglass-214). Only an
outline's lazy branches (0067), rows read a page at a time (0034) and the files' view said that they were loading.

## Decision

- **A source says how its list stands**: `stands()` answers `'reading'`, `'here'` or `{ failed: why }`, the same in every
  source (`SaysStands`). The kit works out the rest by one rule, `listShows`: what is here is shown; nothing is empty only
  where the app says `'here'`.
- **With nothing said, a list that holds nothing is still being read.** In a build for working on, the console says so after
  five seconds, and what to write.
- **What is here stays.** A list read again, or refused as it is, keeps its lines.
- **The loading look is faint lines the size of what is coming** (`ListStanding`), in the place the first of them will have.
  It takes its room at once and is seen only after 300 ms, so a quick list never flashes. It breathes a little at full and is
  still at the other tiers and where motion is calm.
- **It is read out once**, after the same moment: a board says it for all of its columns.
- **Refused, the app's sentence and Try again** (`again()`); with no `again` there is no button. The keyboard goes from the
  button to the list as it comes.
- A count, a foot or a New row is drawn only once it is known what there is.
- **A menu that holds nothing opens only where it is being read or could not be.** With nothing said it does not open, as
  before, which says nothing false.

## Reasons

- The mistake was made by leaving something out, so leaving it out must not make it. A list that goes on loading is seen by
  whoever builds it; one that says it is empty is believed.
- One word for every kind of list is learnt once, and an app's one state of a request answers for all that it feeds.

## Alternatives considered

- **Empty unless the app says it is loading.** Nothing changes for an app that leaves it out, which is how it went wrong.
- **`null` for a list not yet read, in place of a word.** Every app that answers an array would have to change, and why a
  list could not be read would have no place.
- **A spinner.** It says nothing of what is coming, and everything moves as that comes.
- **A fourth word, empty.** It could disagree with what the list holds.

## Consequences

- An app whose list may truly hold nothing must say `stands: () => 'here'`; until it does, that list loads for ever. This is
  the one thing an app has to change as it takes this version.
- A calendar, whose days stand already, says Loading… in its head.
- Not covered: parts given plain arrays that say nothing where there are none (a chart, a graph, replies, reactions), and a
  choice list, whose options are known as it is drawn.

## Where it lives

`src/core/stands.ts` (`test/stands.test.ts`), `src/preact/liststanding.tsx`, `src/styles/liststanding.css`, every part that
shows a list, and the demo's List states (`demo/liststates.tsx`); `test/liststates.mjs` with its eight shots.
