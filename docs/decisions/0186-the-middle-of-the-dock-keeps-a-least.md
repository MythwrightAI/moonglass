# 0186: In a narrow window the middle of the dock keeps a least, and the panels beside it are put away

## Status

accepted

## Date

2026-12-16

## Context

Panels beside the middle are sized in pixels. As a window narrowed they kept their size and the middle gave way, until nothing
in it could be read (moonglass-172). Since 0.105.0 they gave way only once the middle had nothing left.

## Decision

- **The middle keeps `dock-middle`**, a token, 360 px as an app comes. 0 leaves the dock as it was.
- **The panels beside it give way first**, by their share, down to 200 px or their own width where that is less.
- **Then they are put away, one at a time**, the right one first: each is a strip of its views' marks, as a folded panel is.
- **A mark shows the panel over the middle**, which is not moved, and the same mark or Esc puts it away. A view in it opened
  by a command is shown so too.
- **The layout kept is untouched.** Wide again, the dock is as it was, and nothing of this is saved.

## Reasons

- What is worked on is in the middle; the panels are about it.
- A panel that has no room beside the middle still has it over the middle, for as long as it is looked at.

## Alternatives considered

- **Panels stacked under the middle.** It changes the order of everything on the page, and an editor has no page to scroll.
- **Folding them in the layout itself.** A window made wide again would not know which the person had folded.
- **The left one put away first.** The left one is most often the way about (a tree, a list), and the right one is about
  what is chosen.

## Consequences

- A panel put away is taken off the page, as a folded one is: what it would lose it keeps with `useKept`.
- `app.away` says which views are in panels put away, and `app.showAway` shows one.
- Panels sharing the room by a ratio are left to share it.

## Where it lives

`src/core/narrow.ts`, `Workbench` in `src/preact/workbench.tsx`, `bare` in `src/preact/viewdrawer.tsx`; `test/narrow.test.ts`,
`test/narrow.mjs`.
