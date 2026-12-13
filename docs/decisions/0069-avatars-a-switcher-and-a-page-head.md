# 0069: Avatars, a workspace switcher and a page head are the kit's

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client must look no different from today's as it moves onto moon glass (the owner's bar for 0.6). Its
frame shows people and agents as avatars and stacks of them, a workspace switcher at the top of its side panel (a
lettered tile, a bold name, a menu) and a page head over every page (a big title, Follow, who is here, a gear). moon
glass had none of them, so the client would draw its own.

## Decision

- **`Avatar`**: a person's or an agent's picture where the app gives one, else their initials (`initialsOf`), in three
  sizes by the look's scales; nearly square by the kit's corners, or a true circle where asked; coloured by the name
  from the look's eight where asked (`colourOf`).
- **`AvatarStack`**: avatars overlapping, the last place "+N" where there are more than it shows (`stackOf`), who is in
  it said to a screen reader (`stackSaid`).
- **`WorkspaceSwitcher`**: a lettered tile (`tileLetters`), the name in bold, a chevron. A press opens the app's own
  registered menu below it, as a menu opens by the keys, so the keyboard goes in and comes back on Esc.
- **`PageHead`**: a big title and a line under it, the page's buttons at its right, the body scrolling under a head
  that stays. What the buttons are (Follow, a stack, a gear) is the app's.
- No word of any app is in them: a workspace, a person and a page are what any app has.

## Reasons

- The client's look carried over as parts every app can use, rather than drawn again by each.
- An avatar keeps the corners' rule; a circle is a true circle, which the rule allows.

## Alternatives considered

- **Avatars as an app's own markup.** Each app would size, colour and stack them its own way.
- **A switcher with a menu of its own.** Menus are registered (decision 0027); a second kind would not keep their keys.

## Consequences

- A picture is the app's to give, as an address the page may load; the kit fetches nothing.

## Where it lives

- `src/core/avatar.ts`, `src/preact/avatar.tsx`, `src/styles/avatar.css`; `test/avatar.test.ts`, `test/avatars.mjs`;
  `demo/team.tsx`.
