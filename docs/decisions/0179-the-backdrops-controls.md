# 0179: The backdrop's controls, opened by a key no list says

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, of the small panel on the backdrop's demo page (the scene, its palette, density, speed and wind,
the tier, a line of figures): "can we make a secret hot key for these controls on the animation?" (moonglass-149). The
panel was the demo's alone. Every command of an app has a key and is listed (0040, the keys check), which a secret one
is not; and a backdrop is an app's own scene, put up with a setting of the app's.

## Decision

- **The panel is a part, `BackdropControls`**, put once in an app beside whatever draws its backdrop. It floats at the
  bottom right over anything, is moved by its head or by Alt and the arrows, and offers what the scene has: a palette for
  the flowers, a hue for the bubbles, a wind for what falls.
- **What a person changes is laid over what the app says** (`src/core/backdropset.ts`): over the scene, its options and the
  tokens applied (0052). It shows at once and is kept on that machine; Reset gives the app's own again. The app hears
  nothing and need keep nothing.
- **Another scene picked in the app's own setting afterwards stands.** A scene chosen here is kept with the app's scene it
  was chosen over, and counts only while that is the app's.
- **It is drawn at the app's tier, always.** The panel first had a tier of the backdrop's own; the owner took it out on
  2026-12-15 (moonglass-163, 0.201.0), and one kept from before is let go of.
- **Alt+Shift+B opens and shuts it** wherever the keyboard is but in a field. An app may give another key, or none.
- **One list of names says which commands are unlisted on purpose** (`UNLISTED`): the palette, the shortcuts sheet, the
  Hotkeys page and what keys would clash with leave those out, and the keys check lets them be. No command can say it of
  itself, so nothing else goes missing from the lists unseen.

## Reasons

- Laid over in the one part every app draws its backdrop with, it is one line in any app, whatever its setting.
- A flag on a command would let any be hidden by whoever adds it; a name in a list is seen when it is added.

## Alternatives considered

- **The app's setting changed by the panel.** Each app would have to wire each knob, and most have no setting for a wind.
- **The tokens.** They are the app's tuning, in its files; a person's fiddling would be lost or written over them.
- **`shown: () => false` on the command.** The Hotkeys page still lists one that has keys, as it should for the rest.

## Consequences

- An app that lists commands itself asks `isListed`.
- Nothing says that an app's own command is on the same keys: an app that has one gives the controls another. The demo's
  Lanes moved to Ctrl+Alt+B for it.
- An app without the part carries only the scene it draws; with it, all four.
- Alt with a letter that types a sign, as on a Mac, is now heard as that letter for every binding.

## Where it lives

`src/core/backdropset.ts`, `src/backdrop/control.ts`, `src/preact/backdropcontrols.tsx`, `UNLISTED` in
`src/core/commands.ts`; `test/backdropset.test.ts` and `test/backdropcontrols.mjs`.
