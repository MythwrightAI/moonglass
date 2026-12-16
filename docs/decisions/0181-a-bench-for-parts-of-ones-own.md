# 0181: A bench for parts of one's own

## Status

accepted

## Date

2026-12-15

## Context

The owner wants a workspace a person can use in minutes, most of it from parts that are there and the rest made by agents
while the person works (moonglass-159). Two agents new to the kit were asked for a panel each, one from the kit's parts and
one drawn by its own code. Both did it in about 12 minutes, more than half of that in a queue for a browser that is this
machine's alone. Of the rest, reading before the first file was the most, about two and a half minutes, and both named the
same thing as what would have saved it: a small whole example with its page, its build and its check.

## Decision

- **`panel.mjs new` hands over a small whole panel**, not a form to fill in: a list, one opened beside it, an act the app
  may refuse, its states, its logic with a test, its styles. `--drawn` hands over one drawn by its own code, its points
  dragged. Each has nothing wrong with it as it comes, and a check holds it.
- **`panel.mjs look` is one command for an agent**: it builds, checks the types, runs the tests, draws every state at three
  widths, dark and light, and at the lower tiers, and says in words what can be told wrong: errors, what stands out or is
  cut, what the keyboard cannot reach, what has no name, a state that never came to what it is named for. It names the
  pictures, for what cannot be told.
- **A state may name keys and drags, and they are real**: pressed in a page of its own by the browser, not sent by script,
  which shows neither where the keyboard goes nor whether a drag works.
- **The bench keeps a browser of its own**, one page at a time, for a panel's folder: started by the first look, ended after
  15 minutes with nothing asked. It listens to this machine alone.
- **Code is changed in place.** The kit and Preact are in a bundle of their own that stays, and a panel's parts are drawn
  by stand-ins that call the newest code, so a part keeps what it holds. Where its code asks for its state in another
  order it begins anew: handed on by order alone, it would be wrong with nothing said.
- **`takePart` puts a built panel into an app that runs**, by the same stand-ins. New code is drawn out of sight first and
  is not put in where it fails. It is taken only from the app's own address.

## Reasons

- Reading was the largest part that is the kit's to mend, and an example that runs is read faster than a guide.
- Two seconds from a change to what it looks like is short enough that an agent looks after each change.
- A panel mended while a person uses it must not lose what they were doing, nor take the app down.

## Alternatives considered

- **A dev server of somebody else's.** It would be a dependency, and the kit has none.
- **A page of every part with its states.** Wanted too, for pictures in the list of parts; the bench can draw it later.
- **What a part held carried over by hand**, saved and given back. Every panel would have to write it, and few would.

## Consequences

- Measured on 2026-12-15 on a shared machine: a look takes about 3.6 s the first time and 3 s after. At rest
  the bench is about 380 MB and no processor time that could be measured.
- An app that takes parts in carries the whole kit (`shareParts`), since it cannot know which parts will be asked for.
- Two agents made the same two panels again with the bench. One took 4 min 40 s in all where it had been about 12 min,
  the other about 6 min where it had been 11 min 21 s. Most of that is the queue for a browser gone: without it their
  own work went from about 5 min to 3.8 and 5.8. One agent each, so it is a hint and no average. Both named what the
  first example left wrong and what `look` had not told, and that is mended here.
- A hook of the panel's own whose inside changes is not seen by the order its part asks in; the part should be given a new
  name then.
- The bench cannot tell whether a panel is good, or that its words are right: the pictures are for that.

## Where it lives

`scripts/panel.mjs`, `scripts/panel/` (the two examples), `scripts/bench/`, `src/core/live.ts`, `src/preact/live.tsx`,
`docs/own-parts.md`; `test/bench.mjs`, `test/liveparts.mjs`, `test/live.test.ts`.
