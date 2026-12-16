# 0190: A button that removes is plain at rest

## Status

accepted

## Date

2026-12-16

## Context

`.mg-button.danger` came in with `askSure` (0.216.0) as a button tinted in the error ink at rest: a red edge on a red
ground. Mythwright's client draws a button that removes otherwise (`button.danger:hover`): plain at rest, its edge and
words in the error ink only when pointed at. That holds for every one of them there, in a row (Revoke…, Remove, Delete
forever) and in the question that asks first (Remove this project, Delete forever) alike. The client built on the kit
measured the difference (its gap 306) and left its removal buttons with no `danger` meanwhile.

## Decision

- **`mg-button danger` is plain at rest**, drawn as any button, and **its edge and words are in the error ink while it
  is pointed at or holds the keyboard** (`:hover`, `:focus-visible`), on no ground of red.
- This is the kit's default, not a variant: there is no tinted form left.
- `askSure`'s button that says yes keeps `danger`, and so is drawn the same way.

## Reasons

- A list with Remove on every line is a wall of red when each is tinted; plain, the eye goes to what the lines say,
  and the red says what a button does at the moment it is about to be pressed.
- The kit's parts are drawn as Mythwright's client draws them, and that client is moving onto the kit
  (`look` decisions 0061, 0072, 0130 among others). One default the client can use as it is beats a variant it would
  have to ask for on every button.
- Keyboard users are told what pointer users are: the ink comes with `:focus-visible`, as the focus glow does (0162).

## Alternatives considered

- **A variant (`danger quiet`) beside the tinted default.** Two forms of the same meaning, and every Mythwright-drawn
  button would have to say the quieter one; nothing in the kit or its apps used the tinted form but `askSure`.
- **Plain only in Mythwright's looks, by a variable.** The kit's own looks would keep the wall of red, and a look
  would decide what a button means by its colour at rest, which no look does for any other button.
- **Red on `:focus` too, not only `:focus-visible`.** A button pressed with the pointer would stay red after the
  pointer left it, which Mythwright's does not do.

## Consequences

- `askSure`'s question, opened by a press, shows its yes plain until it is pointed at or the keys move to it; the
  title and the button's own word ("Remove", never Yes) say what it does. The shot `asked-sure` is taken again.
- An app that wants a removal plain at rest and red when pointed at says `mg-button danger` and nothing more.

## Where it lives

`src/styles/dialog.css` (`.mg-button.danger`), `src/preact/asked.tsx` (`danger`), `test/asked.mjs`.
