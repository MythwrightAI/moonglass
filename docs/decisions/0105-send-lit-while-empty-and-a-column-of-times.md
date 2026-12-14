# 0105: Send lit while nothing is written, and a column of times

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's composer draws its Send arrow in the accent whatever is written, dimmed while there is nothing to send
(`.composer-box .send` in its client); the kit's bar drew it in the dim ink, so an empty composer's Send was grey in the
new client and orange in Mythwright's (gap 108). Mythwright's tables have columns of times, Created and Last edited,
shown as how long ago in the dim ink with the moment exactly on pointing, and sorted by the moment (`views/table.tsx`'s
`When`, `stamps.ts`); the kit's fields had no kind for a moment, so the client wrote them as words and sorted the words
(gap 109).

## Decision

- **Send in a composer's bar is in the accent while nothing is written**, dimmed to 0.4 as Mythwright's; the token
  `send-idle` (`accent` or `dim`) gives the app the choice.
- **A field's kind may be `time`**: its cell a moment (milliseconds, or a time written ISO's way) drawn as how long ago
  (`since`: `5m ago`, `3d ago`) in the dim ink on one line, exactly when on pointing (`exactly`: `29 Nov 2026, 10:07 PM
  MST`, in the field's `clock`, the reader's zone and hours, or the browser's), a clock for its head's icon, never
  edited, and sorted by the moment since its value is a number.

## Reasons

- Mythwright's client moves onto the kit without looking any different.
- A choice of the app's is a token, as every look value is (0052); a moment is kept as one and written for the reader,
  never kept as words that sort wrongly.

## Alternatives considered

- **Send dimmed for every app.** Mythwright's look is the bar's; the other look stays one token away.
- **The app's own cell for times.** Every app with a Created column would write the same cell, and a gallery or card
  would still write the number.

## Consequences

- The client's four stamp columns of words can become two times and two names.
- A search of a view's words does not yet find a time by the words it is shown in.

## Where it lives

`src/styles/composerbar.css` and `src/core/tokens.ts` (`send-idle`); `src/core/moments.ts`, `src/core/windowed.ts`,
`src/core/cells.ts`, `src/preact/table.tsx`, `src/styles/table.css`; `test/moments.test.ts`, `test/composerbar.mjs`,
`test/rules.mjs`.
