# 0197: The button that deletes for good is red, in the question that asks first

## Status

proposed

## Date

2026-12-18

## Context

0190 draws every button that removes plain at rest, the one in the question that asks first among them. In such a question
two plain buttons stand side by side, and nothing but their words says which of them cannot be taken back. The owner asked for
it on a card of Mythwright's client: in a question that deletes for good, the button that does it stands on a red ground with
white words, beside Keep it, with no third button. The client drew it with a class of its own meanwhile.

This entry amends 0190: its line that there is no tinted form left, and its line on `askSure` where what goes cannot be had
back. The rest of it holds: a button that removes in a row or a menu, and a question whose answer can be undone, are plain at rest.

## Decision

- **`mg-button danger filled`** has white words on `--mg-error-ground`, a deep red. It is for the one button that deletes for
  good, in the question that asks first, and nowhere else.
- **In Mythwright's looks that is 70% of the error ink over black**, as its client draws it. In the kit's own it is the red
  each has for its light look, in the dark one too. Every look says its own.
- **White words stand out from it by 4.5 to 1 or more in every look**, worked out in a test as the red's own words are.
- Pointed at or with the keyboard its edge is the error ink; its ground and words stay.
- **`askSure({ forever: true })`** draws it, beside Keep it, and the keyboard begins on Keep it.

## Reasons

- The question is asked once and alone. There is no list of them to be a wall of red, which was 0190's reason.
- What cannot be undone is told apart from what can, before anything is pointed at.
- Enter pressed a moment too soon, by a hand still on it from the press before, keeps the thing.

## Alternatives considered

- **`danger` red in every question.** Most questions ask about what Undo or the Trash brings back; red on each would say nothing.
- **70% of the error ink over black in every look.** White words come to 4.0 to 1 in Calm, 4.35 in Neutral and 4.4 in the kit's
  first look, whose error inks are pale so as to be read on a dark page. With less of the ink the words can be read, and the
  ground is a brown and no red.
- **The words in the look's ink on its red, unmixed.** In the dark looks the red is made to be read as words on a dark ground,
  so it is too pale to stand under white ones.
- **The keyboard on the red button**, as `askSure` has it on its yes. One Enter too many would delete for good.

## Consequences

- Mythwright's client can let go of its `mw-delete`.
- A look made later says its own, and is held to the test.
- A dialog of an app's own draws its button with the same class, and keeps to two buttons.

## Where it lives

`src/styles/dialog.css`, `src/styles/moonglass.css` and `src/styles/looks/mythwright.css` (`--mg-error-ground`), `src/preact/asked.tsx` (`forever`),
`test/errorink.test.ts`, `test/asked.mjs`.
