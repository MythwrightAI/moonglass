# 0191: A map of frames that hold things is laid out by the kit and opened in place

## Status

accepted

## Date

2026-12-16

## Context

ArgoFab's plan was a flat grid of lanes that the owner could not read (argofab-89, 2026-12-15): what was wanted was the big
items in one view, then what each is made of, and so on down. ArgoFab built that for its plan in levels, knowing nothing of
plans, so that the kit could take it (moonglass-151). The owner asked on 2026-12-16 (argofab-116) for ArgoFab's board to open
at a top layer of big building blocks, each drilled into down to the technical. The kit's diagram (0171) is flat, and its boxes
hold words only.

## Decision

- **`layLevel` and `layAlone` lay out things that hold things** (`src/core/framemap.ts`), pure: a thing is an id, what it is
  inside and a kind the app names; a link is its two ends and a kind. The first `open` levels are in sight, the last of them as
  cards and those over it as frames sized to what they hold; or one thing opened alone with the others of its level small
  beside it, what it waits on before it.
- **Links between two frames are gathered into one arrow at their edges**, its count the app's words; a link from a part to a
  part of another frame is drawn only as either is pointed at, held or chosen. The lighter of two ways is a link back, never
  a fault, and a link a longer way says already is not drawn at rest.
- **Layers or rows, whichever is drawn larger in the room**: the kit's own layers (`layDiagram`), or rows read left to right
  and down (`src/core/framerows.ts`) for a chain too long for one line. The frames of a level stand where its things stood on
  the level over it.
- **`FrameMap` draws it**, the app drawing each card's face and each frame's head, zoomed and panned by `navigate`, one stop of
  Tab with the arrows from box to box, Enter opening, Esc and Backspace going out. Every change grows out of what was there by
  `transform` alone, and is drawn at once with calm motion or at the flat tier.

## Reasons

- One part draws the plan, a system's parts and a site's pages alike; only the faces are the app's.
- A level opened where its things stood shows which card became which frame, which the owner asked for by name.
- Taken whole from ArgoFab, it was already measured against a plan of 50 parts and laid out by tests there.

## Alternatives considered

- **Frames in the diagram (0171).** The diagram is drawn from text a reader wrote, and its boxes are words; holding the app's
  drawing and opening in place would make it two parts in one.
- **The force-laid graph (0035) with groups.** It is for thousands of things in no order; a plan reads in the order of what
  waits on what.
- **Left in ArgoFab.** Mythwright's own client and other apps would write it again.

## Consequences

- ArgoFab imports it from the kit and drops its copy, as card moonglass-151 says.
- Going into a thing by zooming in far enough is the app's, told the scale by `onView`.
- What it costs to grow 300 boxes was measured only in a headless browser, which draws on the processor.

## Where it lives

`src/core/framemap.ts`, `src/core/framerows.ts`, `src/preact/framemap.tsx`, `src/styles/framemap.css`; `test/framemap.test.ts`,
`test/framemap.mjs`; the demo's Build plan.
