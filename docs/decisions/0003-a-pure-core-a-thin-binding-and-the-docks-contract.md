# 0003: A pure core, a thin binding, and the dock's contract

## Status

proposed

## Date

2026-12-11

## Context

The first prototype (a vehicle factory demo, 2026-12-11) had to settle how 0002's framework-free core and its Preact
binding divide the work, and what the dock promises, before anything else is built on them. Mythwright's client
(`ui/src/panes.ts`, `commands.ts`, `keyed.ts`, `held.ts`, `window.ts`) and Argo's dock model
(`argo-ui/src/dock.rs`) were read for this and ported as contracts, not shared code.

## Decision

- **The core holds state and rules; the binding draws and listens.** `src/core/` is plain TypeScript, every part a
  pure function or a small class with tests under `node --test`: the registries, the dock, commands and the layered
  keymap, the tiers, held edges, the windowed table's arithmetic, and the immediate panel API's description of
  controls. `src/preact/` turns those into elements and events and keeps no rule of its own.
- **The dock's contract.** A dock is JSON: a tree of splits (`row` or `column`, with a sizing) and groups (tabs and
  the one showing), plus the views closed and where from. A tab is a view's string id from the views registry; a
  saved layout keeps only ids the registry knows. Sizing is Argo's: a ratio, or pixels kept by one side, so widening
  one side panel never moves the other. Every change (open, activate, close, reopen, move to a group or an edge,
  resize) is a pure function from one dock to the next; the binding tells the dock once per gesture (a drop, the
  release of an edge), never during it.
- **Views by kind.** A view is `immediate` (an immediate panel), `table` (a data source), `surface` (a canvas host
  with `resize`, `shown` and `dispose`) or `custom` (the binding's own component). The binding has a renderer per
  kind; a hidden tab stays drawn and its surface is told so, so a viewport is not rebuilt on a switch.
- **Keys in layers, contexts open.** Bindings are built-in, then a package's, then the person's own, the later
  taking the earlier's place for the same keys in the same context (`null` unbinds); the narrowest context where
  the keyboard is is heard first. Contexts are registered by providers with a depth and a test.

## Reasons

- The parts Mythwright measured (held edges, windowed lists, the split tree) were already pure with a thin view;
  keeping that split keeps them testable without a screen, as Mythwright's are.
- A dock that is plain data can be saved, compared, sent to an agent and changed by a command as well as a pointer.
- String ids from a registry are what Argo's closed `u32` panel ids lacked.

## Alternatives considered

- **State held in Preact components.** Faster to write, but the rules would need a browser to test and would move
  with the framework.
- **Argo's floats in the first contract.** Floating groups and popping out into windows are left out until a recipe
  asks; the tree has room for a list of floats beside it, as Argo's has.

## Consequences

- A second binding (web components, a canvas-drawn design system later) is the same core with other drawing.
- The dock has no floats or pop-out windows yet, and the keymap no presses one after another (`g g`).
- Waits on the owner's word before it is accepted.

## Where it lives

- `src/core/dock.ts`, `src/core/commands.ts`, `src/core/app.ts`, `src/preact/`; the tests under `test/`.
