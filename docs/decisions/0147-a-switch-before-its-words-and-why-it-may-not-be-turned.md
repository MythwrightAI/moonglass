# 0147: A switch before its words, and why it may not be turned

## Status

accepted

## Date

2026-12-14

## Context

Gap 215 of Mythwright's client: Mythwright's System sections put a switch before its words, the words at 400 on a 24 px
line (`.code-panel-switch`, `.switch`), and one the reader may not turn is drawn so, with why said. moon glass's
`PropertyView look="setting"` (0132) is Telemetry's: the label first at 600 and the switch at the line's end, and a
toggle could not be refused.

## Decision

- A toggle in a property grid may say why it may not be turned (`grid.toggle(…, hint, refused)`): its switch is then
  faded, said disabled, not turned by a press or a key, and why is said after its words in the faint ink. Whether one
  may is the app's answer (moon glass holds no authority).
- `PropertyView look="system"`: each switch before its words, 8 px from them at 13 px and 400, a line 24 px at least.

## Reasons

- Mythwright's client is the reference for 0.6; one grid of settings, two looks of it.

## Alternatives considered

- **A disabled flag with no words.** A switch that cannot be turned and says nothing leaves the reader guessing.

## Consequences

- `refused` is read as the grid is built, so it follows the app's model as the rest of a row does.

## Where it lives

`src/core/props.ts`, `src/preact/props.tsx`, `src/styles/propsetting.css`, `demo/linesettings.tsx`,
`test/systemswitches.mjs`.
