# 0134: The leaving question in an app's words

## Status

accepted

## Date

2026-12-14

## Context

Before unsaved changes are let go of, the kit asks its own question (0046): "Unsaved changes" in a dialog with a bar,
"… has changes that are not saved. Save them before going on, or let them go?", and Stay, Discard them, Save and go,
whether a tab is closing or something is opened in its place. Mythwright asks in a plain dialog 420 px wide, its title
"… has changes that are not saved" over "Leaving it without saving loses them." or, closing a tab, "Closing it
without saving loses them." with Keep it open and Save and close (`workbench.tsx`). The client's `docs/parity.md` lists
it as gap 136.

## Decision

- **`app.places.leavingWords`**: the question's title, words and answers as functions of what has the changes and why
  it is asked, `close` or `go`, each the kit's own where the app gives none; `look: 'plain'` asks in a plain dialog
  (0114) with Save the primary.
- **`Asking.why`** says which it is.

## Reasons

- The places keep the question and its answers (0046); only its words and look are an app's, so they are plain values
  the app sets, as a theme's are.
- Why it is asked is the places' to know: the binding must not guess it from the dock.

## Alternatives considered

- **Mythwright's words as the kit's own.** The kit's words are an editor's, and other apps word it otherwise.
- **The app drawing the whole question.** Its keys, focus and answers would be written again by each app.

## Consequences

- An app that sets no words asks as before.

## Where it lives

`src/core/places.ts`, `src/preact/places.tsx`, `src/styles/places.css`; `test/leaving.mjs`; the demo's Dealers
(`demo/places.tsx`), with the words turned on from the palette.
