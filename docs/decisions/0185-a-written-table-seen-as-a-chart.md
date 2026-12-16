# 0185: A table in somebody's words is seen as a chart by its reader, and the app keeps that

## Status

accepted

## Date

2026-12-15

## Context

The owner asked for the Chart button Mythwright's client has on a table in a message or a page. An app that draws words by
`Prose` had tables and, apart from them, charts. ArgoFab's chat and its specs want the same.

## Decision

- **`Prose` takes `charts`**, off until an app says it. A table with a column of numbers then has a Chart beside its top right,
  and the `Plot` there is stands in its place once it is pressed.
- **What is read as a number is a plain function** with a table of cases (`src/core/written.ts`), as Mythwright reads them, and
  lengths of time in parts (`5 min 28 s`) besides.
- **What a reader chose is handed to the app to keep**, under a name made of the table's headings.

## Reasons

- How a table is seen is its reader's: nothing is written into the words.
- A table gains a row each day and is still the same table, so it is known by its headings and not by its cells.

## Alternatives considered

- **A fence the writer asks for a chart by.** It is the writer's choice then, and most tables are written with none in mind.
- **The kit keeping it in the browser's storage itself.** The kit keeps nothing of an app's on its own; in a frame with no
  storage it would fail in silence.
- **All of Mythwright's choices over a chart** (what goes along, counting, a colour by a column). Those are for a table of
  records; here are bars or lines, and the key turns a series off.

## Consequences

- Two tables with the same headings are seen alike. That is Mythwright's way too.
- A column with one word in it is no column of numbers, and a table of dates alone has no Chart.

## Where it lives

`src/core/written.ts`, `src/preact/writtentable.tsx`, `src/styles/written.css`, `charts` in `src/preact/prose.tsx`;
`test/written.test.ts`, `test/written.mjs`.
