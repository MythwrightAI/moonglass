# 0044: A side panel is an outline a person rearranges, and a panel folds to a strip at its edge

## Status

accepted

## Date

2026-12-13

## Context

The inventory's ninth step, first part (`docs/mythwright-inventory.md`, item 12). Mythwright's side panel is an
outline of a workspace's things: toggle and mark columns, fold styles, Collapse and Expand all, buttons on a line
that fade in, a line moved by a drag or Alt and the arrows, the panel folded away with a slide, and Pinned and
Recents above the tree. moon glass had `TreeView` (lines, keys, a filter, the shared selection).

## Decision

- **Rules, pure** (`src/core/outline.ts`): where a thing is (`placeOf`), whether it may go under another (never under
  itself or within itself: `mayGo`), the tree with a thing moved (`moved`), where Alt and an arrow move it (`altMove`:
  up and down among its siblings, right into the one above as its last, left out after its parent), where a drag
  lands (`dropOn`, `dropPlace`: before, inside or after a line), every branch (`branches`), the things opened lately
  (`opened`) and a mark's next (`nextMark`).
- **Fed through an `OutlineSource`**: its things, its columns (a toggle, or a mark that turns through its marks), and
  `move` and `set`, each answering yes or a sentence, said on the panel and told to the app.
- **`Outline`**: Pinned and Recents above, then the tree; Expand all and Collapse all; the twist as a chevron, a plus
  or a triangle; a line's buttons (Pin, and the app's own) faded in over the end of its name as it is pointed at or
  has the keyboard; `x` ticks the first toggle column and `m` turns the first mark column; a drag shows a ghost and a
  line (or a box) where it would land; Esc calls it off.
- **A group of the dock folds** (`fold`, `app.foldGroup`, the command "Fold or unfold the panel", Ctrl+\): it stands
  as a strip of its views' marks at its edge, sliding there and back (only while it folds, so no other change of the
  dock moves); a mark on the strip unfolds it to that view. Its size is kept for unfolding.

## Reasons

- The inventory and Mythwright's side panel; the source keeps the rules of where things may go, as the board's does.
- `TreeView` stays as it is for the shared selection's trees; the outline is the side panel's own.

## Alternatives considered

- **Growing `TreeView` to all of it.** Its selection-led model (a line names a pick) and the outline's (a line is a
  thing the person moves) differ; two parts on the same tree rules are plainer.
- **Hiding a folded panel entirely.** A strip keeps its views one click away and says the panel is there.

## Consequences

- An app gives an `OutlineSource`, keeps Pinned (and Recents if it likes) and handles opening.
- `test/outline.test.ts` holds the rules; `test/outline.mjs` checks the demo's Pages and the fold, with the shot
  `outline-drag`.

## Where it lives

- `src/core/outline.ts`, `fold` in `src/core/dock.ts`, `foldGroup` and `panel.fold` in `src/core/app.ts`;
  `src/preact/outline.tsx`, the strip in `src/preact/workbench.tsx`; `src/styles/outline.css`; `demo/pages.ts`.
