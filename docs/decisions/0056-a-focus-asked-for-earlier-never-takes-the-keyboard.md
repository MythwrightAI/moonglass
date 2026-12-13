# 0056: A focus asked for a frame ago is given only where the keyboard has not gone since, and never out of a modal

## Status

accepted

## Date

2026-12-13

## Context

`test/search.mjs` failed now and then: once the typed text came out as `state::hipped`. Ten copies at once failed 9
of 20 runs, in four ways: the palette's fitted list wrong, the search's list holding the palette's commands, letters
lost from the search's box, and Esc not closing it.

A copy of the check that logged every focus and key named the race. `app.openView` gave the opened view the keyboard
in a `requestAnimationFrame`. Under load that frame came up to half a second after the command. The check had by then
opened the palette again and begun to type, and the board's first card took the focus out of the palette: "open view"
went to the card, and so did Esc, so the palette stayed open under the search. The Parts table, opened from the
search, took the next search's letters the same way.

## Decision

- A focus asked for a frame ago (`focusLater`) is given only where the keyboard is still where it was when it was
  asked, or nowhere (what held it left the page), and never out of a modal that is open and not leaving.
- `app.openView` gives the view the keyboard through it. The rule is pure (`mayFocusLater`) and tested.

## Reasons

- Keys a person has begun to type somewhere they chose are theirs. A focus that arrives late is the page's guess
  about where they would go next, and a guess made before they chose must lose.
- A page drawing slowly is the case that matters: a person on a busy machine types ahead of the frames, as the check
  did.

## Alternatives considered

- **Waiting in the check for the view to take the keyboard.** It would hide a page that takes a person's keys.
- **Giving the focus at once, before the view is drawn.** The view's element does not exist until its frame.
- **Never moving the keyboard to an opened view.** Opening a view from the palette and going on with the arrows is
  how the keyboard reaches it (decision 0005).

## Consequences

- Ten copies of `test/search.mjs` at once pass 20 of 20; the check opens a view and the palette in one frame and holds
  the keyboard to the palette.
- Other deferred focuses that cross from one part to another should go through `focusLater`; those inside one part,
  answering its own key, keep their own frame.

## Where it lives

- `src/core/keyboard.ts` (`mayFocusLater`, `focusLater`), `src/core/app.ts` (`openView`); `test/keyboard.test.ts`,
  `test/search.mjs`.
