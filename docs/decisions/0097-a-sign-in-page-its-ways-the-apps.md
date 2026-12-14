# 0097: A sign-in page, its ways the app's

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client shows anyone with no session a page of its own: the product's mark and name with which factory it
is, the command that opens the page signed in, a one-time link refused where it was spent, and signing in or
registering with an invitation (moonglass-10). The new client is to draw it with moon glass, which holds no authority
and decides nothing of who may come in.

## Decision

- **`SignIn` is a part**: a page of its own on the bare ground, a box a little above the middle with the app's head,
  what is said first, a refusal of the app's as a sentence, and the ways in, chosen by a Segmented.
- **The ways in are data the app gives**: each a name, what it says, its fields and its button. What is written is
  handed to the app, whose answer is nothing where it let them in, or a sentence where it refused.
- **A one-time link is the app's**: the part tells it the address's `#` changed while it shows; spending the link and
  saying why it was refused are the app's.
- **Square unless the app says** (`--mg-radius-signin`); its width, room and gap are tokens.

## Reasons

- The kit keeps no keys or sessions (Security, in `AGENTS.md`): a part that takes a password and decides would be an
  authority. Handed to the app, the server answers.
- Ways as data cover a sign-in, a registration with an invitation, and what an app adds later (a code sent by mail)
  without a part for each.

## Alternatives considered

- **A sign-in drawn as a dialog over the frame.** Nothing is behind it with no session; Mythwright draws it as a page.
- **Fields written by the app as children.** Every app would wire the keyboard, the waiting button and the refusal
  itself; the ways as data keep them the same everywhere.

## Consequences

- An app's own check of a field (a password's length) is the browser's (`minLength`, `required`) or its answer's.
- A way with a field the data cannot say (a picker) is not a `SignIn` way; such an app draws its own form.

## Where it lives

- `src/preact/signin.tsx`, `src/styles/signin.css`, `src/core/tokens.ts` (`signin-`); `test/signin.mjs` (the shot
  `signin-page`), `test/corners.test.ts`; `demo/signin.tsx` (Alt+Shift+F).
