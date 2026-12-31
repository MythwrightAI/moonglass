# 0234: In a narrow place, comments stand under the words they are about

## Status

proposed

## Date

2026-12-31

## Context

A document read in a narrow place shows its comments after its last word (`layout="list"`, 0146), so a reader of a long
one does not see that a paragraph was talked about. The margin (0101) needs room beside the page. The card moonglass-441.

## Decision

`CommentedProse layout="under"`: a folded line per thread in a place after the block its last words are in, or at the end
of the innermost list item or footnote round them. The line is the words cut short, how many comments, and who spoke last
where there is room; it is heard as one sentence. Opened, the thread stands under it. `Prose` draws the places itself,
and only where this layout stands round it. A thread on words no longer there, or on words `Prose` did not draw, stands
after the page. The messaging template shows its documents so. 0101 and 0146 both stand.

A line stands against the words over it, at most half as far from them as from what comes after. An open thread has the
type and room of its parts as beside a page: `Prose`'s rules for its elements pass the places by. What is read is held
still in an open thread too, a line that is folded is brought into sight, the keyboard remembered for a thread is let go
of as it folds, and the browser's own anchoring is turned off on the one box that scrolls, only while the part is there.

A folding thread goes at once, without the leave of a presence: still leaving, it would hold what is under it down and
then let it jump, and a press meant for a line there would miss.

## Reasons

- The talk about a paragraph is seen where the paragraph is read.
- Only `Prose` may put anything among what it draws: its next drawing would trip over what another put there.

## Alternatives considered

- **Threads put into the page by a portal or from outside.** Prose's next drawing trips over what it did not draw.
- **Widening the page to hold a margin.** The place is narrow because the app's column is.
- **A width at which the layout changes by itself.** Which place is narrow is the app's to know (0146).

## Consequences

- A thread that follows its words to another place is drawn anew there. Its half written words and the keyboard's caret
  are kept; files attached but not sent, and a refusal's sentence in its box, are not.
- At the very top of a page, where there is nothing to scroll back, a line pressed moves up as a thread above it folds.

## Where it lives

`src/preact/commentedprose.tsx`, `src/preact/commentedunder.tsx`, `src/preact/proseplaces.tsx`, `src/core/commented.ts`,
`src/styles/comments.css`, `src/styles/prose.css`, `src/styles/prosepage.css`, `demo/specpage.tsx`, `test/commented.test.ts`, `test/commentedunder.mjs`.
