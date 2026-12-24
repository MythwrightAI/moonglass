# 0207: An outline's folds move, a name cut short is said whole, and a line stands for what it opens

## Status

proposed

## Date

2026-12-23

## Context

An app built on the kit drew three things over the `Outline`'s own elements, reading what the kit never promised: it
animated a branch's lines open and shut by their `data-line` and `aria-level`; it measured each name and set the kit's
`data-tip` on a line cut short; and it kept an `opens` field on its nodes, a folder that is one lesson opening the lesson,
finding the line to light for the lesson open by walking the tree itself. Each broke as soon as the kit changed how it
draws a line. The owner asked, 2026-12-23, that what an app writes for itself be moved into the kit.

## Decision

- **Fold motion is an option**, `foldMotion` on `Outline`: as a branch shuts its lines shrink to nothing first, then it
  shuts; as one opens its lines grow from nothing as they are first drawn. The lines below move with them. The motion
  tokens' durations and curves (`--mg-motion-enter`, `--mg-motion-leave` and their eases); at once with calm motion or at
  the flat tier. Every change of what is open goes through it, whoever keeps the branches open. Off by default.
- **A name cut short says itself whole** in the kit's tip, as its line is pointed at or reached by the keys, its note for
  a screen reader left out; a name that fits has none. Measured as it is reached, so a narrowed panel is measured anew.
  Always, since a tip only where words are cut is what every list wants.
- **A node's `opens`** names what the line opens where that is not itself. Where `current` names a thing with no line of
  its own, the line that opens it is the current one (`lineOpening`, in the core).
- A screen reader's note is held at its line's corner, so a long name's note makes nothing to scroll to sideways.

## Reasons

- What an app reads of the kit's private elements is a contract nobody wrote; the option is one the kit keeps.
- Moving lines shows where they went; jumping lines lose the eye. The same manners as every other motion of the kit.
- A tip only where a name is cut adds nothing where it is not needed and loses nothing where it is.

## Alternatives considered

- **The app keeps animating the kit's elements.** It broke on any change to the lines' markup, and every app would write it
  again.
- **A CSS transition on the lines' height.** A line's height is not known before it is drawn, and a shutting branch's lines
  are gone from the tree at once; the motion has to run before the shut and after the open.
- **`current` left to the app**, walking the tree. Every app with folders that open something writes the same walk.

## Consequences

- `foldMotion` delays an app's `onExpanded` by the leave duration as a branch shuts, unless motion is calm.
- Lines have `data-tip` set on them as they are pointed at where their names are cut.
- `test/outline.test.ts` holds `lineOpening` and `currentOf`; `test/study.mjs` checks the motion, the tip and the line that
  opens, on the demo's Study.

## Where it lives

`src/preact/outlinemotion.ts`, `src/preact/outline.tsx` (`foldMotion`), `src/core/outline.ts` (`opens`, `lineOpening`),
`src/styles/outline.css`; `demo/study.tsx`, `test/study.mjs`.
