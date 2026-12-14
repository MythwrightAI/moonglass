# 0140: Keys as caps, and a line bare until pointed at

## Status

accepted

## Date

2026-12-14

## Context

The kit draws a command's keys as one `kbd` holding the chord (`Ctrl+K`), in the palette and the keys' sheet. Mythwright
draws them a cap a key with a thin `+` between and the presses of a sequence apart (`KeyCaps`), and its start screen's
lines run a command with no ground until pointed at, their keys at their end. The kit's quiet `mg-button-line` has a
ground. The client's `docs/parity.md` lists it as gap 142.

## Decision

- **`KeyCaps`**: keys as a person reads them, drawn a cap a key, a `+` between the keys of a press, presses apart,
  heard as words; **`capsOf`** in the core reads them.
- **`mg-button-line bare`**: a line with no ground or edge until pointed at, 32 px tall, its name in
  `mg-button-line-name` cut where long.

## Reasons

- Keys drawn as caps are read at a glance and are the same wherever an app shows them; one part keeps them so.
- A bare line is a look of the line that exists, so its keys, width and wrapping stay one.

## Alternatives considered

- **The palette's and the sheet's `kbd` drawn as caps at once.** Their shots and measures, held to Mythwright's in
  0.110, would change for a part nobody asked them to change; they may take `KeyCaps` when asked.
- **A start screen part.** What a start screen runs and offers is the app's; it needs only lines and keys.

## Consequences

- An app shows keys with `KeyCaps` where it shows them as Mythwright does; the kit's own palette keeps its look.

## Where it lives

`src/core/commands.ts` (`capsOf`), `src/preact/keycaps.tsx`, `src/styles/pillbox.css`; `test/smalloptions.test.ts`,
`test/launch.mjs`; the demo's Launch.
