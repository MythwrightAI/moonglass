# 0091: A size token written in CSS, and an outline drawn as a flat rail

## Status

accepted

## Date

2026-12-13

## Context

ArgoFab keeps a page margin of its own because `page-margin` takes a number of pixels and its margin grows with the
window (`clamp(18px, 3vw, 40px)`). Its rail of objectives is moon glass's `Outline` worked round in its own stylesheet:
every line on one edge, a mark said by the line's note rather than read out, its own words for the dot on a folded
heading, the keyboard's line unfilled, and a tag in the accent. Mythwright's Repo heads a panel of files by where it is
at 13 px and 700, and stands each file's size and time in columns at its line's right (89).

## Decision

- **A `px` token may take a length written in CSS** where it says `lengths`: numbers with their units, `clamp`, `min`,
  `max` and `calc`, and `+ - * /`, its brackets closed, at most 120 characters, checked by `cssLengthRefusal` and
  written to its variable as given. `page-margin`, `content-width` and `peek-width` take them; tokens read by the kit's
  code as numbers do not.
- **`Outline` takes the rail's looks as options**, the usual kept: `marks="drawn"`, `indent="none"`, `insideSaid`,
  `cursorMark="ring"` and `tagInk="accent"`.
- **An outline column may be words only read** (`kind: 'words'`, its `width`), and a boxed panel's title is sized by
  tokens (`boxed-title-size`, `boxed-title-weight`).

## Reasons

- A length checked piece by piece can reach no further than its own variable: no `var`, `url`, quotes, `;` or `}`.
  The browser decides whether it makes sense; a value it cannot use leaves the part at its fallback, never another rule.
- Each of the rail's looks is one attribute or one property on a line; an app's stylesheet reaching into the kit's
  classes breaks on any change of them.
- A file's size and time are words to read beside a name, as a toggle and a mark are values beside one: a third kind of
  column keeps the line's layout and its buttons' room in one place.

## Alternatives considered

- **Any CSS value, trusted.** A file of tokens is data an app may load from anywhere; a value ending a declaration
  could add rules to the page.
- **A length kind of its own.** Every size the stage reads in CSS would need its kind changed, and a number would still
  be the usual way to say one.
- **A step rail as a part apart from `Outline`.** It would repeat the keys, the folding, the cursor and the lazy branches
  for the sake of five looks.

## Consequences

- A token that takes lengths may hold a string: the kit's code never reads one as a number, and an app's code asks
  `number()` only of a token that takes none.
- An app's own `px` token takes lengths by saying `lengths: true` when it defines it.

## Where it lives

- `src/core/tokens.ts` (`lengths`, `cssLengthRefusal`), `src/core/outline.ts` (`OutlineColumn`), `src/preact/outline.tsx`,
  `src/styles/outline.css`, `src/styles/panel.css`; `test/tokens.test.ts`, `test/framed.mjs`, `test/repo.mjs` (the shot
  `outline-repo`); `demo/repo.tsx` (Alt+Shift+P).
