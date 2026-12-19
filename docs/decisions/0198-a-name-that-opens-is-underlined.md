# 0198: A name that opens its thing is underlined as it is pointed at, with nothing behind it

## Status

proposed

## Date

2026-12-18

## Context

What opens a thing by its name was drawn in three ways as it was pointed at: a person mentioned, a card's tag, a crumb, a page's
line and a member's box got a ground, a page's own path an underline, a linked row nothing. The owner asked for one rule: a name, a
title or an id that one can press shows an underline as it is pointed at and no background, and with the keyboard its quiet line;
buttons with a word of their own and icon buttons keep their ground.

This entry amends 0168, whose mentions took a ground as they were pointed at (moonglass-179). The rest of 0168 holds.

## Decision

- **A name that opens its thing** (a card's tag, a mention, a crumb, a page's line, a line of a page's contents, a member's box, a file
  in a list, a passage with comments, a linked row) **is underlined, 1 px in its own ink, while it is pointed at. Nothing is drawn
  behind it**, under the pointer or with the keyboard, which has the line round it that everything has.
- A chip keeps the ground it has at rest; a line chosen keeps the ground that says so.
- A name that opens nothing shows nothing.
- **A line of a list that is the title of what it opens says `named`** (`mg-button-line named`). A line that runs something, as the
  launcher's, is a button with a word of its own and keeps its ground (0140).
- The kinds are said in one sheet, `src/styles/names.css`.

## Reasons

- A ground under a word makes a button of it. An underline has always said that a word leads somewhere.
- One sheet and one test keep a new kind from bringing its own way.

## Alternatives considered

- **No mark but the pointer's hand.** On a touch pad it is seen late, and it says nothing in a picture.
- **The underline at rest too.** Right for a mention in a text (0168); a list of forty members or cards would be forty lines.
- **The rule for whole lines of navigation as well** (a side panel's, the inbox's, settings, search results). Each is a line one presses
  anywhere, with other things on it, and its ground says how far it goes. Left as they are until the owner says otherwise.

## Consequences

- What a name is has to be said when a part is made: a name of a thing, or a word of the button's own.
- An app's own names are its own to draw; `mg-button link` is underlined at rest.

## Where it lives

`src/styles/names.css`, `test/names.test.ts`, `test/names.mjs`.
