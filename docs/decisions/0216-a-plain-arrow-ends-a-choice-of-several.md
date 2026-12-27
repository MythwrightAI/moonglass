# 0216: A plain arrow ends a choice of several lines of an outline

## Status

proposed

## Date

2026-12-27

## Context

[0203](0203-several-lines-of-an-outline-chosen-at-once.md) lets several lines of an outline be chosen, and says that "a
choice of several stays as the arrows move". In use, two lines chosen stayed chosen as the keyboard went on, a key that
acts on one line was still refused, and only Esc helped. MoonForge asked for the file manager's way, and claude-code
decided for it on 2026-12-27.

This replaces that one point of 0203 and the alternative it set aside for it, "Plain arrows letting a choice of several
go". The rest of 0203 holds.

## Decision

- A plain ↑, ↓, Home or End, and ← or → where it goes to another line, ends a choice of several: the line gone to alone
  is chosen, and the app is told once. At either end, where ↑, ↓, Home or End have no line to go to, the choice ends on
  the line with the keyboard. ← or → that only folds or unfolds a branch keeps the choice.
- Among pictures the arrows keep the same rule.
- With Shift held, and with Ctrl, Alt and Ctrl+A, the choice is as 0203 says.
- Where an app has Space alone choose lines (`several.space`), a choice of several stays as the plain arrows move, since
  the arrows and Space are how a choice is made there.

## Reasons

- It is how most file lists choose, so nobody has to learn that Esc ends it.
- 0203's reason against it, that Ctrl+Space would have nothing to add to by the keys alone, does not hold: Ctrl and an
  arrow already move the keyboard and keep the choice.

## Alternatives considered

- **As 0203 had it.** A choice left behind refuses a key for one line, and only Esc ends it.
- **A plain arrow ending the choice where Space chooses too.** A second line could then not be reached to add it.

## Consequences

- A person who chose lines apart with plain arrows and Ctrl+Space uses Ctrl and the arrows, unless the app sets `space`.
- A table's ticked rows stay as the arrows move, as before.

## Where it lives

`followed` in `src/core/outlinechoice.ts`, the arrows in `src/preact/outline.tsx`; `test/outlinechoice.test.ts`,
`test/outlineseveral.mjs`; the note `plain-arrow-ends-a-choice` in `updates/0.399.0.json`.
