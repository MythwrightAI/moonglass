# 0086: A value raw or as a tree, and two values' differences as one tree

## Status

accepted

## Date

2026-12-13

## Context

Mythwright shows what a run's step received and gave, and much else read as JSON, raw or as a tree with a switch
between them (the client's `JsonView`, item 47), and History is to say what a change changed as a value's
differences. Its tree is drawn whole, two hundred entries of a branch at a time with a press for more.

## Decision

- **`ValueView`**: a bar (a search, Raw and Tree as a `Segmented`, Copy) over the value. Raw is its JSON two spaces in,
  monospace; Tree a line an entry, each branch its count and a box to fold it, each leaf its key and its value in its
  type's ink. Raw unless the app says (`shown`, `onShown`, so it keeps the person's choice).
- **Drawn a row at a time**: the open tree is flattened (`valueLines`) and windowed by number, so a list of thousands
  draws only what is in sight; no "show more" press.
- **The tree opens two levels at first**; what a person folds or opens is kept as the paths turned from how they start
  (`turnedWith`). The keys are an outline's: ↑ ↓ j k, → l opens or goes in, ← h folds or goes up, Home End, Enter or
  Space turns (`treeStep`); the cursor is the list's active descendant, so the keyboard stays on the box as rows come
  and go.
- **A search finds lines by key or value** (`valueFound`) and opens the branches over them (`openFor`); Enter and
  Shift+Enter go between them, round the ends.
- **`ValueDiff`**: two values compared key by key and a list by its places (`valueDiff`), drawn as one tree: added in
  the go ink, removed in the error ink, a changed leaf saying what it was struck through beside what it is; branches
  with a change open, the same folded; the counts in its bar (`diffCounts`).

## Reasons

- A step can give a value of thousands of entries; windowing the flattened tree keeps it as fast as any list.
- One tree for a difference reads as the value does: a person finds the key they know and sees what became of it.

## Alternatives considered

- **The tree as nested elements, as the client draws it.** Every open entry is an element; a long list needed its
  "show more" press.
- **A difference as two trees side by side.** Twice the width for the same words, and the eye goes back and forth.
- **Copy as JSON, YAML, TOML, XML or CSV, as the client offers.** A form of the app's own; the kit copies JSON and an
  app may give its own `copy`.

## Consequences

- Each row is one height, so a long string is cut on its line; its whole is in its tip and in Copy.
- A list of values compared by place marks every later place changed where one is put in early; keys, where a list
  has them, are the app's to compare first.

## Where it lives

- `src/core/values.ts`, `src/preact/values.tsx`, `src/styles/values.css`; `test/values.test.ts`, `test/values.mjs`
  (the shot `value-views`); `demo/values.tsx` (Alt+Shift+V).
