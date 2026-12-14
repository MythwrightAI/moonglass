# 0092: An emoji picker and reactions

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's client puts emoji in what people write and reactions on messages and comments: a picker found by name with
the reader's recent first and the factory's own emoji (a name and a picture each) among the rest, and chips under what
was said with how many and who, the reader's own lit (gap 5). The new client stands a row of five emoji in for them.
Its talking waits on it.

## Decision

- **The kit offers much-used emoji as plain values** (`EMOJI_SET`, about 130, each with the words it is found by,
  written in the source and nothing fetched); an app adds its own with `ownEmoji(name, picture)`, written `:name:`.
  Finding, the recent, the grid's keys and a reaction turned on or off are pure (`core/emoji.ts`).
- **`EmojiPicker` and `Reactions` are parts**: the picker a box and a grid with the keys; reactions chips whose press is
  drawn at once and asked of the app, put back with the app's sentence where it refuses. The picker of `Reactions`
  stands on the page's body.
- **A reaction's chip is square unless the app says** (`--mg-radius-reaction`), as every corner in the kit is.
- **A popover places itself from whatever holds what is fixed in it**: a group's backdrop filter at the full tier, a
  dialog's.

## Reasons

- An emoji set of its own keeps the kit fetching nothing and lets every app find the same emoji by the same words;
  the few hundred another client offers are an app's to add where it wants them.
- Drawn at once, a reaction feels as fast as a press; asked of the app, the kit decides nothing of who may react.
- A popover inside a group at the full tier stood far from its anchor (the date picker in a dialog stood 450 px off) and
  under the group beside it; measuring its own origin costs one read, and the page's body is above every group.

## Alternatives considered

- **Every emoji Unicode has, with its names.** Thousands of lines to keep current, most never chosen.
- **The picker as a registered menu.** A menu's lines are words; a grid of pictures with a box to find them is a part.
- **Every popover on the page's body.** A popover's keys are heard by the part round it (a select's list); on the body
  they would not reach it.

## Consequences

- Emoji are drawn in the system's font: a machine with no colour emoji font draws boxes (the browser checks here do).
- A popover other than the picker's still stands under a group beside its own where it is that tall.

## Where it lives

- `src/core/emoji.ts`, `src/preact/emoji.tsx`, `src/styles/emoji.css`, `src/preact/fields.tsx` (`Popover`);
  `test/emoji.test.ts`, `test/reactions.mjs` (the shot `reactions-picker`), `test/fields.mjs`; `demo/reactions.tsx`
  (Alt+Shift+Z).
