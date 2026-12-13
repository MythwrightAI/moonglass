# 0065: An inbox change may be answered later, the line drawn as it will be and put back if refused

## Status

accepted

## Date

2026-12-13

## Context

Inbox lines (decision 0055) asked the app's `InboxSource.change` and took its answer at once: true, or a sentence.
Mythwright's client asks its daemon, which answers a moment later and may refuse. A synchronous answer forced the
client to say yes before it knew, and to undo by hand when the daemon said no.

## Decision

- **`change` may answer with a promise** of true or a sentence. A promise that fails is a refusal, its message the
  sentence (`inboxAnswer`).
- **Meanwhile the line is drawn as it will be** (`pendingLine`): read or unread, saved or not, and going (faint, out of
  the keys' way) while it is being put away or done.
- **A refusal puts the line back**, says the sentence on the list and in a toast, and gives the keyboard back to the
  line where it had gone on from it. Done, the toast and its Undo are as before; Undo is a change like any other.

## Reasons

- What a person did shows at once, as Mythwright's client shows it, while the daemon decides.
- A refusal said where the line comes back is the one place a person looks.
- The same answer shape as a cell's (`ask`), so an app answers both alike.

## Alternatives considered

- **Waiting for the answer before drawing anything.** A list that does nothing for a moment after each key reads as
  broken, and keys pressed meanwhile land on lines about to go.
- **Leaving the refusal to the app.** Every app would put the line back its own way, or not at all.

## Consequences

- An app whose source answers later must tell the list (`listen`) once the change is made, as before.
- Two changes to one line answered out of order are drawn in the order asked, the last answer winning.

## Where it lives

- `src/core/inbox.ts` (`InboxAnswer`, `inboxAnswer`, `pendingLine`), `src/preact/inbox.tsx`; `test/inbox.test.ts`,
  `test/inbox.mjs`; `demo/inbox.tsx`.
