# 0236: An app's named colours are tied by their id, told one way, and asked about before they go

## Status

accepted

## Date

2026-12-31

## Context

An app whose work has colours of its own could show one and change it where it is ([0159](0159-a-colours-transparency-and-the-one-swatch.md)),
and a framed page's colours stand in a bar by their names ([0161](0161-a-colour-chosen-where-its-swatch-is.md)). There was no
list of them to work with: none to add to, name or put in order, no count of where a colour is used, and no safe way to take
one away. The picker offers bare colours, so one that is picked loses its name at once, and a later change never reaches it
(moonglass-450).

## Decision

- **A named colour is `{ id, name, value, uses }`, and what uses it holds the id.** The name is only for reading. The app
  counts the uses; where it does not know, it says null, and the list says so and never 0.
- **`SwatchList`** lists them, a line each: the grip, the colour as the one `Swatch`, the name, the uses, Rename and Remove,
  and a box to add one. Every change is the app's to answer, with nothing or a sentence that refuses it; what has no handler
  is not offered.
- **A change is shown as the hand moves and kept once.** `onShow` is told each colour on the way, `onChange` the last one, as
  the picker closes, and only where it is another than it opened with. For that a `Swatch` tells `onClosed`, once, however
  its picker is closed.
- **Taking away one that is used, or may be, asks first**: the bare colour kept where it stood, which is chosen to begin
  with, or another named one in its place. One used 0 times goes at once. The app does the work.
- **The picker offers them first, by name.** `swatches` of `ColourPicker`, `ColourField`, `Swatch` and `SwatchPair` takes
  named colours beside bare ones: a line each with its colour and name, one stop of Tab and the arrows along them, scrolled
  where they are many. Two of one colour are two.
- **One choice is told one way.** One that is chosen is told as named, by its id (`onNamed`), and not as a changed colour
  too, nor as `onClosed` when that was the last thing told. Without `onNamed` its colour alone is told, as a bare one's.
- **A value is tied by `named`**, the id the app holds: that one is marked and its name stands at the field. Moved by hand,
  typed or chosen from the bare ones, `onChange` is told and the app lets go. An id that is not offered any more is the bare
  value. Esc in a `Swatch` puts back a tie by `onNamed` alone, and tells nothing where nothing was touched; a `ColourField`
  keeps what was chosen, as it always has.
- **What Esc and a refusal put back in the list is what stands**: the last change that is still waiting for its answer, else
  the last colour the app kept, and never one it refused meanwhile.
- **The grip, the order and the small acts are one piece** (`orderedlines.tsx`) for this list and `OptionsList`, which looks
  and answers as it did.

## Reasons

- An id is what no one edits. Tied by name, a colour renamed would leave everything that used it, and two apps writing at
  once could tie a thing to another colour.
- One step of Undo is what a person did: they chose a colour. Every colour on the way as a step would bury the last one.
- With the bare colour kept, nothing looks any different, so it is the answer that does no harm when Remove is pressed in
  haste.
- Told both ways, an app that lets go of the name as its colour is changed would lose the name it was just given.

## Alternatives considered

- **Tied by the name, as a framed page's palette is.** A page's variables are never renamed by a person; an app's colours are.
- **The kit changing what uses a colour.** It does not know the app's things, and would need to be handed all of them.
- **`onChange` told as the hand moves, as `Swatch` has it.** Every app would work out by itself where a step of Undo begins
  and ends, and none could tell a picker that is closed.
- **A named colour as one more kind of `OptionsList`.** An option wears one of the look's tones and is known by its name; the
  two share how they are ordered and little else.
- **Refusing to take away one that is used.** The person would have to find each use first, which the app can do for them.

- **The named ones as squares in a row, their names in their tips.** Two blues beside each other are told apart only by
  pointing at each; a line with the name is read at once.
- **Every part that hands swatches on taking named ones.** A sketch's slate, a page's palette and the image template have
  nobody to tell a name to, and would lose it without a word: they go on taking bare colours.

## Consequences

- A `Swatch`'s picker stays open after a name is chosen, so a name and then Esc are two things told; an app that makes a step
  of Undo of each has two.
- An app keeps the colour being moved apart from its steps, as the demo does.
- An app that cannot count leaves `uses` out, and every removal then asks.
- `OptionsList` keeps its own way of dragging over a long list, which does not scroll; `SwatchList` scrolls.

## Where it lives

`src/core/namedcolours.ts`, `src/core/drag.ts` (`dragPace`), `src/preact/swatchlist.tsx`, `src/preact/instead.tsx`,
`src/preact/orderedlines.tsx`, `src/preact/options.tsx`, `src/preact/swatch.tsx` and `src/preact/fields.tsx` (`named`,
`onNamed`, `onClosed`), `src/preact/colourpicker.tsx`, `src/styles/swatchlist.css`, `src/styles/swatch.css`; the demo's Named
colours (`demo/namedcolours.tsx`); `test/namedcolours.test.ts`, `test/namedcolours.mjs` with the shot
`named-colours`.
