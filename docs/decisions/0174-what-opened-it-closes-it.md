# 0174: What opened it closes it

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, on ArgoFab's model menu: pressing its button while the menu shows should hide it, and that should
be the default for every part of moon glass (moonglass-141). It seemed never to close: the press outside the menu closed
it, and the same press's click on the button opened it again. Eight parts each had their own listener for a press
outside, some knowing their button and some not.

## Decision

- **A press on what opened a menu, a list or a popover closes it and leaves it closed**, in every part, with nothing for
  an app to do. `app.menus` has the rule in the core: a menu asked for again by a press on the element it was opened from
  closes; asked for from another it moves there; a right press, which opens at a point, moves. Asked for again with no press
  since, as an app does when what the menu holds has come, it is drawn anew.
- **The binding says what was pressed** (`src/preact/opener.ts`), so whoever calls `app.menus.show` from a button hands
  nothing over; one that must can (`from`). Every other part that opens something puts it away through `usePutAway`:
  the button's own press is left to turn its state over, and what is still open after it is closed.
- **By the keys**: ↓ on a button that says `aria-haspopup` opens it as a press does. Opened by Enter or Space, a menu of
  things to do has nothing lit, so Enter or Space again closes it and runs nothing; ↓ then lights the first. A list with a
  line checked rests on that one, and Enter again keeps it. Esc closes with the keyboard back on the button.
- **`aria-expanded`** is put on the button by what it opened, where it says `aria-haspopup`.
- **A swatch opened by a single press (0161) is closed by the next**, so a double press there ends closed; where a single
  press is the app's, a double press opens it as before, and a press while it is open closes it.

## Reasons

- It is what a person expects of any button that shows something, and the owner's word.
- Held in one place, a part added later has it; held in each, two of eight had it wrong.

## Alternatives considered

- **Every caller handing over its button.** Each app's menus would go on as they were until each was changed.
- **Closing on the press and swallowing the click after it.** The button's own state would no longer agree with what is
  shown, where the button keeps it.
- **The first item lit by Enter, as before.** Enter again would run it, where the rule says it closes.

## Consequences

- An app's own way round it can go. A check that pressed Enter twice to choose a menu's first item presses Enter, ↓,
  Enter.
- 0161's "as do a double press" holds no more for a swatch with `pressOpens`.

## Where it lives

`src/core/menu.ts` (`Menus.show`), `src/preact/opener.ts`, `src/preact/menu.tsx`, `src/preact/fields.tsx` (`Popover`);
`test/menu.test.ts` and `test/openers.mjs`, which goes through every view, the starter and the templates.
