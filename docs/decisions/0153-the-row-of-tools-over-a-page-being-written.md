# 0153: The row of tools over a page being written

## Status

accepted

## Date

2026-12-14

## Context

Gaps 249 and 251 of Mythwright's client (its phase 26, M2 and M4; moonglass-90 and 92). Mythwright's row over a page
being written lays its tools in runs with a rule between, offers the kind of line under ¶ and a small ▾, has a to-do
list, and ends with Comment, an icon and its words 30 px tall at 12.5 px. moon glass's `ComposerTools` (gap 16) took
one run of tools with no kind of line and no to-do, and an `IconButton` with `words` was 28 px tall at 13 on 13.

## Decision

- `ComposerTools groups`: the tools in runs, a rule between each run and the next, 1 px in the line's colour, 6 px from
  the tools either side; `tools` stays for one run.
- `ComposerTools kinds`, `kind` and `onKind`: the kinds of line the app offers, drawn as ¶ and ▾ 36 px wide at the end
  of the first run, opening the composer bar's menu (`BarMenu`, now with `checked`) with the kind the caret is in
  checked and given the keyboard. Which kind the caret is in, and what a kind does, are the app's.
- A to-do list is the format tool `todo`, beginning each line with `- [ ] `, drawn as a ticked box.
- `IconButton look="worded"`: an icon and its words 30 px tall, the words at 12.5 px on the look's line, 8 px in and 6
  apart, in the dim ink until pointed at.

## Reasons

- Each is how Mythwright's row draws it, and the client is to look as it does.
- The kinds are the app's list, not the kit's: a page's editor offers lists, quotes and code as kinds where a message's
  box offers headings alone.
- The menu is the composer bar's own, so the two kinds-of-line menus are one part.

## Alternatives considered

- **A rule as a tool of the list (`'|'`).** It would make a format tool of what is not one; runs say the same plainly.
- **¶ wherever the app puts it.** Mythwright's stands at the end of the first run alone; an option for it waits for an
  app that wants it elsewhere.
- **The worded look as a new part.** It is an `IconButton` that says its words, at another size.

## Consequences

- The room a row folds by takes ¶ and the rules into account; ¶ never goes under "…".
- `BarMenu` focuses the line checked where it has one, the first otherwise.

## Where it lives

`src/core/format.ts`, `src/preact/composertools.tsx`, `src/preact/composerbar.tsx`, `src/preact/head.tsx`;
`src/styles/composer.css`, `composerbar.css`, `head.css`; the demo's Writing row (`demo/writingrow.tsx`);
`test/format.test.ts` and `test/writingrow.mjs` with the shot `writing-row`.
