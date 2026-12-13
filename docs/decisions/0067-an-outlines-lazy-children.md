# 0067: An outline's lazy children: fetched as a branch is first opened, a loading line then the children or the refusal

## Status

accepted

## Date

2026-12-13

## Context

An outline (decisions 0044, 0053) drew the tree its source gave whole. Mythwright's side panel holds workspaces of
pages, tables and folders whose children the daemon sends only when a branch is opened. A source had to fetch every
branch first, or fake children.

## Decision

- **A thing may be `lazy`**: its children are asked of the source's `load(id)` as it is first opened, once. The answer
  may be at once or a promise; a failed one is a refusal, its message the sentence (`loadRefusal`).
- **Meanwhile one line stands in the children's place**: loading, faint (and pulsing at full); a refusal's line says
  the sentence in the error ink (decision 0066). Enter or a click on it asks again.
- **What came is kept** while the outline is drawn: shut and opened again, nothing is asked. A lazy child is lazy in its
  turn. Children the app gives a lazy thing itself are its own and are not asked for.
- **The rules are pure** (`withLoaded`, `toLoad`, `placeholderId`); a line in place of children is not moved, dropped
  on or opened as a thing.

## Reasons

- A tree as large as a workspace is had a branch at a time, as Mythwright's daemon sends it.
- A line where the children will be says what is happening exactly where a person looks.
- Kept by the outline, the children fetched need no store of the app's own.

## Alternatives considered

- **The app filling children into its own nodes.** Every app would draw its own loading and refusal lines, and the
  outline could not tell a branch not yet fetched from a leaf.
- **A spinner on the branch's line.** It says nothing of a refusal, and moves the branch's name.

## Consequences

- An app that changes a lazy thing's children on the server tells the outline by giving them itself, or by a new id.
- Expand all asks every lazy branch at once.

## Where it lives

- `src/core/outline.ts` (`lazy`, `load`, `Loaded`, `withLoaded`, `toLoad`, `loadRefusal`), `src/preact/outline.tsx`,
  `src/styles/outline.css`; `test/outline.test.ts`, `test/lazy.mjs`; `demo/archive.tsx`.
