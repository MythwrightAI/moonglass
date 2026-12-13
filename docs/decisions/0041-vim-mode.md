# 0041: Vim mode in the boxes written in, off until a person turns it on

## Status

accepted

## Date

2026-12-13

## Context

The inventory's eighth step, second part (`docs/mythwright-inventory.md`, item 10), after the Hotkeys page
([0040](0040-a-persons-own-keys.md)). Mythwright's client has a built-in Vim mode, off by default, for the boxes
written in: Normal, Insert and Visual, counts, operators and text objects, registers shared by the page, and a status
line. The owner asked for the kit to be usable without a mouse, and Vim mode for those who want it.

## Decision

- **The machine is pure** (`src/core/vim.ts`): `vimKey(state, field, key)` takes one key of a box (its words and caret)
  and hands back the box and Vim after it, and whether the key was Vim's. Normal, Insert, Visual and Visual Line;
  counts; d, c, y, > and < over motions (h j k l w b e W B E 0 ^ $ gg G f t F T ; ,) and text objects (iw aw iW aW i"
  a" i' a' i( a( i[ a[ i{ a{ ip ap); x X s S D C Y p P J r ~; u and Ctrl+R; `.`; registers (the unnamed, `"a` to `"z`,
  `"0`). What it leaves is not Vim's: Ctrl and a letter, Tab, and Esc in Normal with nothing typed, so the app's keys
  and closing what is over the page still work.
- **The page hears it** (`hearVim`): off until the setting `vim` is on (or the palette's "Turn Vim mode on or off");
  then every textarea, and any box marked `data-vim`, starts in Normal. A key Vim takes is kept from the keymap; a
  change is written to the box with an `input` event, so the app's state follows. The registers are the page's. A
  status line at the foot of the page says the mode, and the keys of a command not yet whole.

## Reasons

- The inventory and the owner's keyboard-first rule; off by default, so nobody meets it unasked.
- Pure, so its cases run in milliseconds; the binding only reads and writes a box.

## Alternatives considered

- **Mythwright's own Vim, ported whole.** It works on its editor's blocks and signals; the kit's boxes are plain text,
  and the machine is written against them, its cases taken as the contract.
- **Vim's keys as keymap commands.** Counts, operators and pending keys are a grammar, not bindings; the keymap still
  hears every key Vim leaves.

## Consequences

- `/` and `?` searches, macros and marks are not made; a box that is rich text (item 26) will give Vim its lines.
- `test/vim.test.ts` holds the machine; `test/vim.mjs` checks it in the demo's boxes, with the shot `vim-visual-line`.

## Where it lives

- `src/core/vim.ts`; `src/preact/vim.ts`; `src/styles/vim.css`; the setting in `demo/help.tsx`.
