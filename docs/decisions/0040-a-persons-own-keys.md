# 0040: A person changes any key on the Hotkeys page, told first what it would clash with, and F6 goes round the panes

## Status

accepted

## Date

2026-12-13

## Context

The inventory's eighth step (`docs/mythwright-inventory.md`, item 10). moon glass had keymap layers (built-in, a
package's, the person's own: [0005](0005-every-app-has-keys-and-one-navigation.md)), contexts, held keys, the `?` sheet and the palette,
but no way for a person to change a key, and nothing for moving between panes. Mythwright's client has a Hotkeys page
(rebind, clashes, JSON) and F6 round the panes. Vim mode, the rest of the item, is its own minor version (0.26.0).

## Decision

- **A person's keys are the own layer**, set by `app.setOwnKeys` and read by `app.ownKeys`; the app keeps them where it
  keeps a person's settings, told by `app.listen`.
- **Rules, pure** (`src/core/hotkeys.ts`): `rebind` gives a command other keys where it is heard, unbinding its keys
  there in the own layer; `reset` puts a command back; `clashesOf` names what new keys would replace (same place) or
  be heard before or after (`anywhere` against a named place); `keptFromPress` keeps Ctrl, or Command on a Mac, as
  `mod`; `ownToJson` and `ownFromJson` (a sentence for each binding that cannot be read); `paneStep`.
- **`HotkeysPage`**: the commands by where their keys are heard, searched by name or keys. Change records the next
  keys pressed (Esc stops), takes them where nothing clashes and says the clashes first where something does (Use or
  Cancel). Put back, Put every key back, Export and Import. A command kept out of the palette is listed where it has
  keys.
- **F6 and Shift+F6 go round the panes**: the bar, the rail and the dock's groups (anything marked `data-pane`), giving
  the keyboard back where it last was in each.

## Reasons

- The inventory, and the owner's keyboard-first rule: every key a person may change.
- Clashes said before they are taken, so a change never silently takes a key from another command.

## Alternatives considered

- **Editing a JSON file of keys.** Kept as Export and Import; recording the keys pressed is what a person expects.
- **Refusing keys that clash.** A person may want them; they are told and choose.

## Consequences

- An app keeps `app.ownKeys()` and calls `app.setOwnKeys` when it starts; the demo keeps them in the browser.
- `test/hotkeys.test.ts` holds the rules; `test/hotkeys.mjs` checks the demo's page and F6, with the shot `hotkeys-page`.

## Where it lives

- `src/core/hotkeys.ts`, `focusPane`, `ownKeys` and `setOwnKeys` in `src/core/app.ts`; `src/preact/hotkeys.tsx`;
  `src/styles/hotkeys.css`; `demo/help.tsx`.
