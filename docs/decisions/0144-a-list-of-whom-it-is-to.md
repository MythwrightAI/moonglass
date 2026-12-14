# 0144: A list of whom something is to, as a look of the tag box

## Status

accepted

## Date

2026-12-14

## Context

Gap 192 of Mythwright's client: Mythwright's new conversation names whom it is to in a box of chips 24 px tall at
12.5 px, with everyone who may be chosen always listed under the box, each line 28 px with what it is (a person, an
agent, a bot) at 11 px beside the name (`.conversed-to`, `.conversed-chosen`, `.conversed-one`, conversed.css). moon
glass's `TagBox` (0028) drew 22 px chips at 12 px and offered at most eight in a popover, saying nothing of what each is.

## Decision

`TagBox look="people"`: the same chips, keys and offers, drawn as Mythwright's To. Its offers are listed under the box
in the page's flow (no popover, all of them, scrolling past 132 px); `kinds` says what each is, drawn faint beside its
name; `none` is said where nobody is left to offer. The arrows and Enter choose from the line typed in as before.

## Reasons

- One part for every list of chips typed into (0028); the people look is the look, not a second part.
- Mythwright's client is the reference for 0.6.

## Alternatives considered

- **A people picker of its own.** It would repeat the tag box's keys (Enter, comma, Backspace) and its offers' order.
- **Kinds in the default popover too.** The default stays the small popover every form has; nothing asked for it there.

## Consequences

- What each is comes from the app (`kinds`), the kit deciding nothing of who someone is.

## Where it lives

`src/preact/fields.tsx` (`TagBox`), `src/styles/fields.css`, `demo/writingto.tsx`, `test/writingto.mjs`.
