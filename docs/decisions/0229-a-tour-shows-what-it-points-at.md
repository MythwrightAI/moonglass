# 0229: A guided tour shows what it points at

## Status

proposed

## Date

2026-12-30

## Context

A tour lights a part of a page. Where the part stood in a folded panel, behind another tab, in a closed view or in a
closed section, the card said it could not find it; far down a list, the light fell on something else; and a wait went on
for what was there and hidden (moonglass-427). ArgoFab unfolds panels itself before each step. It plays a host's
`TourPlayer` over prototypes that keep the moon glass they were made with, so only the player and the script the host
writes in are today's.

This adds to [0165](0165-a-guided-tour-played-inside-its-frame.md) and [0178](0178-a-tour-waits-for-next.md).

## Decision

- **The page's side opens what hides a target**: the panel a step names (`within`), else the view the element is in,
  then closed `<details>` round it. Where a selector finds nothing and no panel is named, it opens the views one after
  another, waits for each to be drawn, and puts the layout back after each that was not it; five seconds for all. A list
  is scrolled to the target. A panel put away that lies over the target goes.
- **Opening is asked for** by a further field in the `find` message (`open`), once a step: for a target as the step
  begins, for a drag's end before the drag, and for what is lit only after the step is done and the usual settling has not
  found it. Every other find only looks. An older side does not know the field and answers as before.
- **A wait counts once the thing is drawn.** Its panel is opened first only where the step names one, else once the time
  is up and the thing is on the page but hidden.
- **The app is the one given** (`bridgeTour(word, app)`), else `window.moonglassTemplate.app`, read at each ask. Only
  what is there is used; with none, the page opens no panel.
- **`withTourScript` writes the side ahead of the page's own scripts.** The side also hears in the capture phase and stops
  the event for others, but at `window` the sides are called in the order they were wired, so only being first wins over
  an older side in the same word. There before the page is, it says it is ready only once the page has been read.
- **Nothing is folded back**, at the next step or at the end.
- **A view that is not open is never opened where places are shown one at a time**, and no view whose id begins with `/`
  is tried: opening those would go to another page.

## Reasons

- Folding back would move what the person is reading under them, and would have to know what the person opened meanwhile.
  What was opened is what the words spoke of; the app's reset of its layout puts everything back.
- Trying panels is allowed beside naming one because an element that was never drawn is not on the page: nothing says
  which view draws it. Opening a view is what a press on its tab does, writes nothing of the person's, and the layout is
  put back. It costs a moment of panels being seen, which `within` avoids.

## Alternatives considered

- **A message of a new kind to open.** A side that does not know a message never answers it, and the player would wait
  12 seconds.
- **The host unfolding the panels.** It cannot reach into a frame of no origin, and each host would do it again.
- **Drawing every view hidden to search them.** Older pages cannot be told to, and views would be built that nobody sees.

## Consequences

- A view tried is built, and a view the tour opens stays; a view that loads its content later than a few frames after it is
  drawn is not found by trying, and needs `within`.
- Panels of apps that are not moon glass's are not opened, and no tab inside a view is pressed to find something.
- A wait for something never drawn (`display: none`) now ends with its sentence.
- A host that writes `tourScript` into a page itself has to write it ahead of the page's scripts.

## Where it lives

`src/core/tour.ts` (`within`, `open`), `src/core/tourbridge.ts` (the page's side), `src/core/framed.ts` (`atPageStart`),
`src/preact/tour.tsx` (the player), `src/templates/kit.tsx`; `test/tour.test.ts`, `test/tour.mjs` with
`test/tourpanels.mjs`.
