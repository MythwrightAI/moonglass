# 0128: Inbox lines as Mythwright's side panel draws its inbox and Saved

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's inbox stands in its side panel: the panel's name, a row saying what waits with Mark all as read, and lines
of two rows, who said it and when over the words on two lines at most (`views/inbox.tsx`, `inbox.css`). Saved takes the
inbox's place under a way back, each line saying where it was said (`views/savedside.tsx`). The kit's `InboxLines`
(0055) draws one row a line with nothing over it. The client's `docs/parity.md` lists these as gaps 154 and 174, ten
readings.

## Decision

- **`look="side"`** on `InboxLines`: each line a grid of its title and when, then what was said (clamped to two lines,
  on 1.35), then `where`, with Mythwright's sizes, room and round unread dot.
- **A head of the panel's own** for either look: `title` with `back` and `titleEnd`, and a row of `said` and `all`.
- **`InboxLine.where`**, drawn faint under the words.

## Reasons

- The keys, holding still, reading by sight, the buttons and the answers are the same; only the layout differs, so a
  look of the part keeps them in one place (0055, 0065).
- Saved is another source drawn in the same part, so its way back belongs to the part's head rather than the app's.

## Alternatives considered

- **A message list for Saved.** Saved lines are inbox lines, with the same keys; a message list has none of them.
- **The head left to the app.** Its room and type would be rewritten by every app as Mythwright's.

## Consequences

- In the side look a saved line says so by Save's own button, not a mark beside when, as Mythwright's does.

## Where it lives

`src/preact/inbox.tsx`, `src/styles/inbox.css`, `src/core/inbox.ts`; `test/inboxside.mjs`; the demo's Side inbox
(`demo/inboxside.tsx`).
