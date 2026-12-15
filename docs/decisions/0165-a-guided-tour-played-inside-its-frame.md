# 0165: A guided tour played inside its frame

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, for ArgoFab: "when its ready to play, please take the user through a simulation of what the
workspace is like and how to use it" (moonglass-122, argofab-49). ArgoFab shows an editor it made in a frame of no
origin, so a tour has to light and work parts of a page the host cannot reach into. The kit already spoke to such a
frame by messages for its palette (0157) and its simulation (0156).

## Decision

- **A tour is plain data** (`Tour`, read by `readTour`, each mistake a sentence naming the step): steps of a `target`
  (a selector, or a box in the page's pixels), what it does (`point`, `press`, `type` its `words`, `drag` to `to`, or
  `wait` `until` the page shows a selector), a `title` and what it `says`, and whether it `hold`s for the person. Its
  `pace` is how long a step shows before it goes on by itself.
- **The page's side answers by messages** in the host's word (`bridgeTour`, or `tourScript` written into a page that
  cannot bundle it): a hello, where a target stands, and a step done. A template answers in `TEMPLATE_TOUR_WORD`. The
  host draws nothing inside the frame, and a page with no answer to the hello within two seconds is refused in a
  sentence (`framedTourPage`). A page tours itself with `ownTourPage`.
- **`TourPlayer` draws over the frame** on the page's body: the target lit with the rest dimmed, a pointer that goes to
  it and presses, and a card beside it with the step's count, Back, Pause, Next and Leave. Its keys are → and Enter, ←,
  Space and Esc, heard on the card, which keeps the keyboard after a step done in the page.
- **At full** the light moves and the pointer glides and presses; at reduced and flat, and with calm motion, each is
  where it goes at once.
- **It ends by telling the app** done or left, and at which step (`onEnd`). A step whose target is not found says so on
  its card and the tour goes on. Nothing is fetched.

## Reasons

- ArgoFab's prototypes run in frames of no origin; a host that reached in would break the frame's policy.
- Data for steps, so an agent writes a tour for what it made, and a check reads it.
- The palette and the simulation already crossed a frame this way: one way of speaking to a framed page.

## Alternatives considered

- **The host drawing in the frame.** A frame of no origin cannot be reached, and should not be.
- **A tour library's own format.** It would bring its own look, keys and fetching; the kit's tiers, keys and words would
  not hold.
- **Steps that run code.** A tour is data an agent writes and a person may read; a step that ran code could do anything.

## Consequences

- Events the page's side makes are not the person's own: a page that checks `isTrusted` will not take them.
- A tour's targets are the page's selectors, so a page that changes them changes its tour; a step not found goes on.
- The card holds the keyboard while it plays; a press in the page takes it there until the next step.

## Where it lives

`src/core/tour.ts` (the data, the protocol, how a tour stands, where the card goes), `src/core/tourbridge.ts` (the
page's side), `src/preact/tour.tsx` (`TourPlayer`, `framedTourPage`, `ownTourPage`), `src/styles/tour.css`, the
templates' `TEMPLATE_TOUR_WORD` (`src/templates/kit.tsx`); the demo's Tour (`demo/tour.tsx`, `demo/tourdata.ts`,
`dist/tourpage.html` built by `./build`); `test/tour.test.ts` and `test/tour.mjs` with the shot `tour-step`.
