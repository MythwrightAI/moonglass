# 0149: Pages in frames of no origin, a box in full screen, and files as they come

## Status

accepted

## Date

2026-12-14

## Context

Gaps 137, 138, 141, 186, 194 and 195 of Mythwright's client. Mythwright shows a page somebody attached in a sandboxed
frame told the reader's colours, its height said back by messages (`ViewFrame`); puts a box into full screen with its
way out over its corner (`FullBox`); draws such a page in place in a message with a foot of its acts; opens a hand-back
over the window with its pictures and parts; has a dashed place to drop files in a record's Attachments; and asks about
many files as they are chosen, pasted or dropped. moon glass had none of these: the client kept stand-ins.

## Decision

- `PageFrame`: the app's page in a frame sandboxed with scripts and no same-origin access, a content policy put ahead of
  it by the kit (`framePolicy`, `framedPage`), hearing only `{ view, ready }` and `{ view, height }` (`frameSaid`), and
  telling it what the app gives as `told`. The app reads the page; the kit fetches nothing.
- `useFullScreen`, `FullBox` and `FullButton`: the same element in full screen as out, Exit full screen over its corner,
  Escape caught on its way down while one of these boxes is in full screen.
- `ShownPage`: a page in place in a message, its foot as Mythwright's, opened larger in the viewer's plain look.
- A `Viewable` may be `drawn` by the app (a hand-back), with no Save where it has no address.
- `DropFiles` and `useFileDrop`: a place to drop, paste or choose files, the files handed to the app.
- `Composer onFiles`: told of files as they come, it answers the ones to take, at once or after a question.

## Reasons

- Each is how Mythwright's client draws it; the client is to look and work as it did.
- The page shown is untrusted: a frame of no origin under a policy that reaches nothing over the network, hearing two
  messages, keeps it from the session, as the templates' frames are kept (AGENTS.md, Security).

## Alternatives considered

- **The kit reading the page by an address.** It would fetch with the session's credentials; reading is the app's.
- **A frame with same-origin access.** Its page could read the app's storage and cookies.

## Consequences

- `srcdoc` is markup from a string, but only into a sandboxed frame of no origin, under the policy; nothing of the
  page round it is reachable from it, and `test/framedpages.mjs` holds that the frame cannot be reached from here.
- An app that wants a page in a larger place than a message gives `ShownPage` a frame that fills its box.

## Where it lives

`src/core/framed.ts`, `test/framed.test.ts`, `src/preact/frames.tsx`, `src/preact/dropfiles.tsx`,
`src/preact/viewer.tsx`, `src/preact/composer.tsx`, `src/styles/frames.css`, `demo/framedpages.tsx`,
`test/framedpages.mjs`.
