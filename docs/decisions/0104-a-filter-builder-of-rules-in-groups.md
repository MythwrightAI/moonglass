# 0104: A filter builder of rules joined by and or or, in groups

## Status

accepted

## Date

2026-12-13

## Context

Mythwright says what a table filled from telemetry keeps, and an automation's If, as rules of three boxes (a field, how
it is held, a value) joined by and or by or, a group of rules a line of its own, three deep at most
(`views/filtergroup.tsx`, `filtergroups.ts`, `views/telemetryfilter.tsx` in its client; gap 105). The kit's filter is
inside `TableViews`' bar, over a view's rows, and cannot be given rules of the app's own boxes; the client listed rules
joined by and only.

## Decision

- **`FilterBuilder`**: a group's lines as Mythwright's (Where, the join chosen on the second line and said on each
  after it, the rule's boxes, a button to remove the line), a group inside a group boxed, "Add a filter rule" and "Add a
  filter group" (joined the other way), three deep at most. A rule's boxes are the app's (`rule`); every change hands the
  app the whole group again, and nothing is kept in the part.
- **`RuleBoxes`**: a rule of three boxes, a field (the app's list or words typed), how it is held (`RuleOp`) and a value
  (words, the app's choices, or none), with why what was typed comes to no rule said under them in the error ink.
- **The groups are pure** (`core/rulegroups.ts`): `{ all: [...] }` and `{ any: [...] }`, the shape Mythwright's daemon
  keeps, with whether a row meets them (a rule that holds nothing back left out), the rules in order, how deep, kept
  and mapped, and one builder's list read and given back (`rulesTopOf`, `rulesListOf`).
- **The keys**: a line added puts the keys in its first box; a line removed, on the line now in its place.

## Reasons

- Mythwright's client moves onto the kit without looking any different, and an automation's If is the same builder.
- What a rule says (a telemetry field, a table's column, a value's kind) is the app's; the kit draws and groups.

## Alternatives considered

- **`TableViews`' filter opened with the app's rules.** Its rules are a view's over the kit's own fields and ops; the
  builder is for rules an app keeps for its own ends, which a view never holds.

## Consequences

- The client's `RuleBoxes` meanwhile (`ui/telemetryparts.tsx`) can go, and its rules joined by or.
- A view's filter in `TableViews` could be drawn by the builder later; it is not changed here.

## Where it lives

`src/core/rulegroups.ts`, `src/preact/filterbuilder.tsx`, `src/styles/filterbuilder.css`; `test/rulegroups.test.ts`,
`test/rules.mjs`; the demo's Rules.
