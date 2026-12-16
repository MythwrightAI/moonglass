# A part of your own

For an agent asked for something no part does (`node scripts/parts.mjs --find "…"` says so). One page: read it, make the
panel, look at it, put it in. Decision [0181](decisions/0181-a-bench-for-parts-of-ones-own.md) says why it is so.

```sh
node moonglass/scripts/panel.mjs new shift-handover --in panels   # a small whole panel, to be changed: a list
node moonglass/scripts/panel.mjs new day-plan --drawn --in panels # the same, drawn by its own code: a line with points to drag
node moonglass/scripts/panel.mjs look panels/shift-handover       # every state in pictures, and what is wrong: about 3 s
node moonglass/scripts/panel.mjs bench panels/shift-handover      # the same in a browser, drawn again as you save
node moonglass/scripts/panel.mjs build panels/shift-handover --out app/panels/shift-handover.js
```

## The order

1. **Make it and look at it as it comes.** It is a list narrowed to a place, one opened beside it, and an act that may be
   refused; with `--drawn` a line over two axes whose points are dragged. Most panels are some of one or the other. You
   need read nothing else first.
2. **Write what it is given and what it tells the app**, at the head of `panel.tsx`. It fetches nothing and keeps none of
   the app's data. What is asked of the app is a function it answers: nothing for yes, a sentence for no.
3. **Write its states** in `states.tsx`: full, empty, not known yet, and one for each thing that can go wrong. `then` does
   in the page what a person would do to come to it (`press('Done')`), and is seen at every width. `keys` are pressed by a
   real keyboard, and `{ drag, by }` dragged by a real pointer, in a page of their own: `look` says where the keyboard went.
4. **Draw it**, with the kit's parts where there are any, and **look** after each change. `look` ends with 1 where
   something is wrong and says what: an error, words that stand out or are cut, what the keyboard cannot reach, a
   field with no name, a key that leaves the keyboard nowhere, a state that looks like another, a wrong type, a failed
   test. It cannot tell whether it is good: open the pictures it names.
5. **Put it in.** `view.tsx` says how it stands in the app: give it the app's data there in place of the sample.

## With the kit's parts

The example is one. What it does that is easily forgotten: the list moves aside for what is opened, a button that waits
is not `disabled` (that takes the keyboard from under the person), and the next line has the keyboard once one is gone.

Import parts from `src/preact/index.ts` alone, so that an app has one of each; plain
functions come from `src/core/`. Colours, sizes and corners are tokens (`--mg-text`, `--mg-dim`, `--mg-line`, `--mg-accent`,
`--mg-error`, `--mg-size`, `--mg-density`), so the panel wears the app's look, dark and light, with nothing said twice.

## Drawn wholly by your own code

`new --drawn` is one, in SVG: that is for up to a few hundred things, for its shapes are elements: they take a press, a name and the
keyboard. A canvas past that. Either way:

- **What it decides is in `logic.ts`**: from a value to a place and back, the nearest point, what a drag does. A test holds
  that with no page.
- **An axis** with round steps is `axisOf` in `src/core/plot.ts`, as `Plot` draws its own. It ends at a round
  figure past the last value (720 ends at 1000): where the end is yours to say, take its steps alone, as the example does.
- **Each thing that is dragged has the keyboard too**: `tabindex={0}`, a `role`, an `aria-label` that says its value, the
  arrows to move it (Shift for farther), Delete to take it away. On an element of an SVG
  it is `tabindex`, all small: `tabIndex` does nothing there. `look` tells what you forgot.
- **A drag** takes the pointer (`setPointerCapture`), writes at most once a frame, tells the app once as it is let go, and
  is called off by Esc.
- **Numbers read from outside** are drawn as they come, never asked for on a timer; nothing moves where nothing happens.

## With an engine's work behind it

The panel does not know the engine. It is given a function, `work: (asked, signal) => Promise<Result>`, and draws what
comes: the last result stays while the next is made, a new asking calls the old one off by its `signal`, and a refusal is a
sentence. `view.tsx` gives it the engine's operation; `states.tsx` gives it a stand-in that answers, one that is slow, and
one that refuses. So the panel is looked at with no engine there, and the engine is changed with no panel.

## Into an app that runs

The app says `shareParts(kit)` once as it starts (`import * as kit from 'moonglass/src/preact/index.ts'`). From then on
`takePart(app, '/panels/shift-handover.js')` puts a built panel in as a view, or its new code in place of the old:

- It is drawn out of sight first. Where it fails there it is not put in, the answer says why, and what stands is untouched.
- What each part you export from the panel's files holds is kept, if its code asks for its state in the same order as
  before; otherwise that part begins anew, and the rest keep theirs.
- It is taken only from the app's own address. It is code and does what the app may do: put in only what the person or
  their agent made. `takeOutPart(app, id)` takes it out.
